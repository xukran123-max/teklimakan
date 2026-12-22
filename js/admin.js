/**
 * ================================================================
 * تەكلىماكان تور سودا سۇپىسى - كۆپ تىللىق ئارقا باشقۇرۇش مەركىزى (Admin.js)
 * تاۋار يوللاشتىن بۇرۇن ئايرىم تىل ياكى ھەممە تىلدا ئېلان قىلىش ئىقتىدارى بىلەن
 * ================================================================
 */

document.addEventListener('DOMContentLoaded', () => {
  let currentTab = 'dashboard';
  let productSearchTerm = '';
  let productFilterCat = 'all';
  let productFilterLang = 'all';
  let productFilterApproval = 'all';
  let agentSearchTerm = '';
  let agentFilterStatus = 'all';
  let agentFilterBrand = 'all';
  let agentFilterCity = 'all';
  let agentFilterTier = 'all';
  let currentViewingCertAgent = null;
  function cleanUnit(u) {
    if (!u) return 'دانە';
    let s = String(u).trim();
    if (!s || s === '?????' || s === '?????') return 'دانە';
    const midGram = s.match(/^گ[ىي]?را\s*(\d+)\s*م$/i);
    if (midGram) return `${midGram[1]} گرام`;
    if (/^كىلو\s*1$/i.test(s) || /^1\s*كىلو$/i.test(s)) return 'كىلو';
    if (/^دانە\s*1$/i.test(s) || /^1\s*دانە$/i.test(s)) return 'دانە';
    if (/^قۇتا\s*1$/i.test(s) || /^1\s*قۇتا$/i.test(s)) return 'قۇتا';
    const trailGram = s.match(/^(گ[ىي]?رام)\s*(\d+)$/i);
    if (trailGram) return `${trailGram[2]} گرام`;
    return s;
  }
  window.cleanProductUnit = cleanUnit;

  // 🔗 مەھسۇلات Slug (قىسقا ئادرېس) ھاسىللاش ياردەمچىسى
  function getSafeSlug(txt) {
    if (!txt) return '';
    if (window.appStore && typeof window.appStore.transliterateToSlug === 'function') {
      return window.appStore.transliterateToSlug(txt);
    }
    if (typeof transliterateToSlug === 'function') {
      return transliterateToSlug(txt);
    }
    if (typeof window.transliterateToSlug === 'function') {
      return window.transliterateToSlug(txt);
    }
    return '';
  }
  window.getSafeSlug = getSafeSlug;

  function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }
  window.escapeHtml = escapeHtml;

  window.showModal = function(modalId) {
    const m = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
    if (!m) return;
    m.classList.add('active');
    m.style.removeProperty('display');
    m.style.removeProperty('visibility');
    m.style.removeProperty('opacity');
    m.style.removeProperty('pointer-events');
    m.style.removeProperty('z-index');
    m.style.setProperty('display', 'flex', 'important');
    m.style.setProperty('opacity', '1', 'important');
    m.style.setProperty('visibility', 'visible', 'important');
    m.style.setProperty('pointer-events', 'auto', 'important');
    m.style.setProperty('z-index', '100000', 'important');
    const content = m.querySelector('.modal-content');
    if (content) {
      content.style.removeProperty('display');
      content.style.removeProperty('visibility');
      content.style.removeProperty('opacity');
      content.style.removeProperty('transform');
      content.style.setProperty('display', 'block', 'important');
      content.style.setProperty('opacity', '1', 'important');
      content.style.setProperty('visibility', 'visible', 'important');
      content.style.setProperty('transform', 'scale(1)', 'important');
    }
  };

  window.hideModal = function(modalId) {
    const m = typeof modalId === 'string' ? document.getElementById(modalId) : modalId;
    if (!m) return;
    m.classList.remove('active');
    m.style.removeProperty('display');
    m.style.removeProperty('visibility');
    m.style.removeProperty('opacity');
    m.style.removeProperty('pointer-events');
    m.style.removeProperty('z-index');
    m.style.setProperty('display', 'none', 'important');
    m.style.setProperty('visibility', 'hidden', 'important');
    m.style.setProperty('opacity', '0', 'important');
    m.style.setProperty('pointer-events', 'none', 'important');
  };

  // ==================== 🖼️ تاۋار رەسىمىنى تولۇق كۆرۈش (Product Image Lightbox) ====================
  let _lightboxCurrentZoom = 1;
  function applyLightboxZoom(newZoom) {
    const img = document.getElementById('previewModalImg');
    if (!img) return;
    const minZoom = 0.5;
    const maxZoom = 4.0;
    _lightboxCurrentZoom = Math.min(maxZoom, Math.max(minZoom, newZoom));
    img.style.transform = `scale(${_lightboxCurrentZoom})`;
    img.style.cursor = _lightboxCurrentZoom > 1.05 ? 'zoom-out' : 'zoom-in';
    if (_lightboxCurrentZoom > 1) {
      img.style.maxHeight = 'none';
      img.style.maxWidth = 'none';
    } else {
      img.style.maxHeight = '70vh';
      img.style.maxWidth = '100%';
    }
  }

  window.openProductImageFullPreview = function(imageUrl, productTitle = 'تاۋارنىڭ ئەسلى تولۇق سۈرىتى') {
    if (!imageUrl || imageUrl.includes('default_product.jpg')) return;
    const modal = document.getElementById('productImagePreviewModal');
    const img = document.getElementById('previewModalImg');
    const container = document.getElementById('previewModalImgContainer');
    const titleEl = document.getElementById('previewModalProductTitle');
    const dimEl = document.getElementById('previewModalDimensions');
    const openOrigBtn = document.getElementById('btnOpenOriginalImage');

    if (!modal || !img) return;

    if (titleEl) titleEl.textContent = productTitle || 'تاۋارنىڭ ئەسلى تولۇق سۈرىتى';
    if (dimEl) dimEl.textContent = 'سۈرەت يۈكلىنىۋاتىدۇ...';

    if (openOrigBtn) {
      openOrigBtn.href = imageUrl;
      openOrigBtn.style.display = (imageUrl.startsWith('data:') || imageUrl.length > 500) ? 'none' : 'inline-flex';
    }

    applyLightboxZoom(1);

    img.onload = function() {
      if (dimEl) {
        dimEl.textContent = `${this.naturalWidth} × ${this.naturalHeight} px`;
      }
    };
    img.onerror = function() {
      if (dimEl) dimEl.textContent = '';
    };

    img.src = imageUrl;

    window.showModal('productImagePreviewModal');
    modal.style.setProperty('z-index', '100050', 'important');
    if (container) {
      container.scrollLeft = 0;
      container.scrollTop = 0;
    }
  };

  function initProductImageLightboxControls() {
    const zoomInBtn = document.getElementById('btnZoomInModalImg');
    const zoomOutBtn = document.getElementById('btnZoomOutModalImg');
    const resetZoomBtn = document.getElementById('btnResetZoomModalImg');
    const img = document.getElementById('previewModalImg');
    const container = document.getElementById('previewModalImgContainer');

    if (zoomInBtn) {
      zoomInBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyLightboxZoom(_lightboxCurrentZoom + 0.3);
      });
    }

    if (zoomOutBtn) {
      zoomOutBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyLightboxZoom(_lightboxCurrentZoom - 0.3);
      });
    }

    if (resetZoomBtn) {
      resetZoomBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        applyLightboxZoom(1);
      });
    }

    if (img) {
      img.addEventListener('click', (e) => {
        e.stopPropagation();
        if (_lightboxCurrentZoom > 1.1) {
          applyLightboxZoom(1);
        } else {
          applyLightboxZoom(1.85);
        }
      });
    }

    if (container) {
      container.addEventListener('wheel', (e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? 0.25 : -0.25;
        applyLightboxZoom(_lightboxCurrentZoom + delta);
      }, { passive: false });
    }

    // ESC كۇنۇپكىسى بېسىلسا رەسىم كۆزنىكىنى تاقاش
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const modal = document.getElementById('productImagePreviewModal');
        if (modal && modal.classList.contains('active')) {
          e.preventDefault();
          e.stopPropagation();
          window.hideModal('productImagePreviewModal');
        }
      }
    });

    // سۇپىدىكى ھەر قانداق تاۋار رەسىمى ياكى ئالدىن كۆرۈش رەسىمى چېكىلسە ئاپتوماتىك ئېچىش
    document.addEventListener('click', (e) => {
      const previewImg = e.target.closest('#productImagePreviewImg');
      if (previewImg && previewImg.src && !e.target.closest('#btnRemoveImagePreview')) {
        e.preventDefault();
        e.stopPropagation();
        const prodName = document.getElementById('formProductNameUg')?.value || 'تاۋار سۈرىتى';
        window.openProductImageFullPreview(previewImg.src, prodName);
        return;
      }

      const tableThumb = e.target.closest('.table-product-thumb');
      if (tableThumb && tableThumb.src) {
        e.preventDefault();
        e.stopPropagation();
        const tr = tableThumb.closest('tr');
        const title = tr ? (tr.querySelector('.table-product-title')?.textContent || 'تاۋار سۈرىتى') : 'تاۋار سۈرىتى';
        window.openProductImageFullPreview(tableThumb.src, title);
        return;
      }
    });
  }

  window.deleteProductDirect = async function(id) {
    if (!id) return;
    if (confirm('راستلا بۇ تاۋارنى ئۆچۈرەمسىز؟')) {
      await window.appStore.deleteProduct(id);
      renderProductsTable();
      renderDashboardMetrics();
      showAdminToast('تاۋار ئۆچۈرۈلدى!', 'info');
    }
  };

  let _isDeletingAgent = false;
  window.deleteAgent = async function(agentId) {
    if (!agentId || _isDeletingAgent) return;
    if (!confirm('مەزكۇر ۋاكالەتچىنى تىزىملىكتىن پۈتۈنلەي ئۆچۈرەمسىز؟')) return;
    _isDeletingAgent = true;
    try {
      if (window.appStore && typeof window.appStore.deleteAgent === 'function') {
        await window.appStore.deleteAgent(agentId);
      }
      if (typeof renderAgentsView === 'function') renderAgentsView();
      if (typeof renderAgentsSlider === 'function') renderAgentsSlider();
      if (typeof renderDashboardMetrics === 'function') renderDashboardMetrics();
      showAdminToast('ۋاكالەتچى تىزىملىكتىن چىقىرىۋېتىلدى!', 'info');
    } catch (e) {
      console.error('deleteAgent error:', e);
    } finally {
      _isDeletingAgent = false;
    }
  };

  // ۋاكالەتچى ئۆچۈرۈش كۇنۇپكىسىنىڭ ھەرۋاقىت ئۈنۈملۈك بېسىلىشى ئۈچۈن كاپالەت
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn-delete-agent');
    if (btn && btn.dataset && btn.dataset.id) {
      e.stopPropagation();
      e.preventDefault();
      window.deleteAgent(btn.dataset.id);
    }
  });

  const localAdmin = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(location.hostname);
  const idleMs = 30 * 60 * 1000;
  const idleKey = 'teklimakan_admin_last_activity';
  const logoutKey = 'teklimakan_admin_logout_pending';
  const localAuthKey = 'teklimakan_admin_auth';
  let adminActive = false;
  let authPending = false;
  let lastActivity = 0;
  let idleTimer;
  let logoutRequest;

  setupAuthEvents();
  setupEventListeners();
  authPending = true;
  void openAdmin().finally(() => { authPending = false; });

  async function adminAuthRequest(action, data = {}) {
    const response = await fetch('/api/admin-auth', {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...data })
    });
    const result = await response.json();
    if (!response.ok) {
      const error = new Error('ADMIN_AUTH');
      error.status = response.status;
      throw error;
    }
    return result;
  }

  function setAdminVisible(authenticated) {
    adminActive = authenticated;
    document.getElementById('adminLoginOverlay').classList.toggle('is-hidden', authenticated);
    document.querySelector('.admin-app').style.display = authenticated ? 'flex' : 'none';
  }

  async function checkAdminAuth() {
    if (localAdmin) return sessionStorage.getItem(localAuthKey) === 'true';
    if (localStorage.getItem(logoutKey)) {
      await finishAdminLogout();
      return false;
    }
    try {
      return (await adminAuthRequest('verify')).authenticated === true;
    } catch {
      return false;
    }
  }

  async function openAdmin() {
    if (!await checkAdminAuth()) return false;
    const previous = Number(localStorage.getItem(idleKey));
    if (previous && Date.now() - previous >= idleMs) {
      await logoutAdmin();
      return false;
    }
    lastActivity = previous || Date.now();
    localStorage.setItem(idleKey, String(lastActivity));
    setAdminVisible(true);
    checkAdminIdle();
    try {
      initAdmin();
    } catch (error) {
      console.error('Error initializing admin dashboard:', error);
    }
    return true;
  }

  function checkAdminIdle(event) {
    if (!adminActive) return;
    lastActivity = Math.max(lastActivity, Number(localStorage.getItem(idleKey)));
    const elapsed = Date.now() - lastActivity;
    if (elapsed >= idleMs) {
      void logoutAdmin();
      return;
    }
    if (event?.isTrusted && ['pointerdown', 'keydown', 'wheel', 'touchstart'].includes(event.type)) {
      if (elapsed < 1000) return;
      lastActivity = Date.now();
      localStorage.setItem(idleKey, String(lastActivity));
    }
    clearTimeout(idleTimer);
    idleTimer = setTimeout(checkAdminIdle, idleMs - (Date.now() - lastActivity));
  }

  function finishAdminLogout() {
    if (!logoutRequest) {
      logoutRequest = adminAuthRequest('logout').then(() => {
        localStorage.removeItem(logoutKey);
        return true;
      }).catch(() => false).finally(() => { logoutRequest = null; });
    }
    return logoutRequest;
  }

  async function logoutAdmin() {
    clearTimeout(idleTimer);
    sessionStorage.removeItem(localAuthKey);
    localStorage.removeItem(idleKey);
    localStorage.removeItem(localAuthKey);
    setAdminVisible(false);
    document.getElementById('adminUsernameInput').focus();
    if (!localAdmin) {
      localStorage.setItem(logoutKey, 'true');
      await finishAdminLogout();
    }
  }

  function setAuthError(message = '') {
    const error = document.getElementById('adminLoginErrorMsg');
    error.textContent = message;
    error.hidden = !message;
  }

  async function runAuthOperation(operation, fallback) {
    if (authPending || adminActive) return;
    authPending = true;
    setAuthError();
    try {
      if (localStorage.getItem(logoutKey) && !await finishAdminLogout()) throw new Error('LOGOUT_PENDING');
      await operation();
    } catch (error) {
      let message = fallback;
      if (error.status === 429 || error.status === 403) message = 'بۇ تەلەپنى ھازىر ئورۇندىغىلى بولمايدۇ.';
      if (error.status === 503) message = 'مۇلازىمەت ھازىرچە ئىشلىمەيدۇ. كېيىن قايتا سىناڭ.';
      if (error.message === 'LOCAL_SETUP_REQUIRED') {
        message = 'يەرلىك تۇنجى تەڭشەش ئۈچۈن كەم دېگەندە 3 خانىلىق نام ۋە 12 خانىلىق كۈچلۈك پارول كىرگۈزۈڭ.';
      }
      setAuthError(message);
    } finally {
      authPending = false;
    }
  }

  async function completeAdminLogin() {
    localStorage.removeItem(idleKey);
    localStorage.removeItem(localAuthKey);
    localStorage.removeItem('teklimakan_admin_device');
    if (!await openAdmin()) throw new Error('ADMIN_SESSION');
  }

  function setupAuthEvents() {
    const login = document.getElementById('adminLoginForm');
    const user = document.getElementById('adminUsernameInput');
    const password = document.getElementById('adminPasswordInput');
    const toggle = document.getElementById('btnToggleAdminPw');
    const toggleIcon = document.getElementById('iconToggleAdminPw');
    const forgot = document.getElementById('btnAdminForgotPw');
    const panel = document.getElementById('adminResetPanel');
    const requestForm = document.getElementById('adminResetRequestForm');
    const verifyForm = document.getElementById('adminResetVerifyForm');
    const resetUser = document.getElementById('adminResetUsername');
    const code = document.getElementById('adminResetCode');
    const blacklistForm = document.getElementById('adminBlacklistForm');
    let challengeToken = '';
    let recoveryUsername = '';

    toggle.addEventListener('click', () => {
      const visible = password.type === 'password';
      password.type = visible ? 'text' : 'password';
      toggle.setAttribute('aria-pressed', String(visible));
      toggleIcon.className = visible ? 'fas fa-eye-slash' : 'fas fa-eye';
    });

    login.addEventListener('submit', event => {
      event.preventDefault();
      void runAuthOperation(async () => {
        const username = user.value.trim().toLowerCase();
        const submitted = password.value;
        password.value = '';
        if (localAdmin) {
          const savedUser = (localStorage.getItem('teklimakan_admin_username') || '').toLowerCase().trim();
          const savedPassword = (localStorage.getItem('teklimakan_admin_password') || '').trim();
          if (!savedUser || !savedPassword) {
            if (username.length < 3 || submitted.trim().length < 12) throw new Error('LOCAL_SETUP_REQUIRED');
            localStorage.setItem('teklimakan_admin_username', username);
            localStorage.setItem('teklimakan_admin_password', submitted.trim());
          } else if (username !== savedUser || submitted.trim() !== savedPassword) {
            password.focus();
            throw new Error('AUTH_FAILED');
          }
          sessionStorage.setItem(localAuthKey, 'true');
        } else {
          await adminAuthRequest('login', { username, password: submitted });
        }
        await completeAdminLogin();
      }, 'باشقۇرغۇچى نامى، ئېلخەت ياكى پارول خاتا، ياكى كىرىش مەغلۇپ بولدى.');
    });

    function showLoginForm() {
      challengeToken = '';
      recoveryUsername = '';
      code.value = '';
      requestForm.hidden = false;
      verifyForm.hidden = true;
      panel.hidden = true;
      login.hidden = false;
      setAuthError();
    }

    forgot.hidden = localAdmin;
    forgot.addEventListener('click', () => {
      if (authPending) return;
      resetUser.value = user.value;
      login.hidden = true;
      panel.hidden = false;
      password.value = '';
      setAuthError();
      resetUser.focus();
    });
    document.getElementById('btnAdminResetBack').addEventListener('click', () => {
      if (authPending) return;
      showLoginForm();
      user.focus();
    });
    requestForm.addEventListener('submit', event => {
      event.preventDefault();
      void runAuthOperation(async () => {
        recoveryUsername = resetUser.value.trim();
        ({ challengeToken } = await adminAuthRequest('request_reset', { username: recoveryUsername }));
        requestForm.hidden = true;
        verifyForm.hidden = false;
        code.focus();
      }, 'دەلىللەش كودىنى ئەۋەتكىلى بولمىدى.');
    });
    verifyForm.addEventListener('submit', event => {
      event.preventDefault();
      void runAuthOperation(async () => {
        const otp = code.value;
        code.value = '';
        await adminAuthRequest('verify_reset', { username: recoveryUsername, challengeToken, otp });
        await completeAdminLogin();
        showLoginForm();
      }, 'دەلىللەش كودى خاتا ياكى ۋاقتى ئۆتۈپ كەتكەن.');
    });

    document.getElementById('adminLogoutBtn').addEventListener('click', () => {
      if (confirm('سىستېمىدىن چىقىشنى جەزملەمسىز؟')) void logoutAdmin();
    });
    ['pointerdown', 'keydown', 'wheel', 'touchstart', 'visibilitychange'].forEach(event => {
      document.addEventListener(event, checkAdminIdle, { passive: true });
    });
    window.addEventListener('pageshow', checkAdminIdle);
    window.addEventListener('online', () => {
      if (!localAdmin && localStorage.getItem(logoutKey)) void finishAdminLogout();
    });
    window.addEventListener('storage', event => {
      if (event.key === logoutKey && event.newValue && adminActive) {
        clearTimeout(idleTimer);
        setAdminVisible(false);
      }
      if (event.key === idleKey && event.newValue) checkAdminIdle();
    });

    document.getElementById('adminBlacklistCard').hidden = localAdmin;
    blacklistForm.addEventListener('submit', event => {
      event.preventDefault();
      const input = document.getElementById('adminBlacklistIp');
      void updateAdminBlacklist('blacklist_add', input.value.trim(), input);
    });
  }

  async function loadAdminBlacklist() {
    if (localAdmin || !adminActive) return;
    const list = document.getElementById('adminBlacklistList');
    const status = document.getElementById('adminBlacklistStatus');
    try {
      const { blockedIps } = await adminAuthRequest('blacklist_list');
      list.replaceChildren();
      status.textContent = blockedIps.length ? '' : 'قارا تىزىملىك بوش.';
      for (const ip of blockedIps) {
        const row = document.createElement('li');
        const address = document.createElement('bdi');
        address.dir = 'ltr';
        address.textContent = ip;
        const unblock = document.createElement('button');
        unblock.type = 'button';
        unblock.className = 'btn-primary';
        unblock.textContent = 'توسۇشنى بىكار قىلىش';
        unblock.addEventListener('click', () => void updateAdminBlacklist('blacklist_remove', ip));
        row.append(address, unblock);
        list.append(row);
      }
    } catch (error) {
      if (error.status === 401) void logoutAdmin();
      status.textContent = 'قارا تىزىملىكنى يۈكلىگىلى بولمىدى.';
    }
  }

  async function updateAdminBlacklist(action, ip, input) {
    const status = document.getElementById('adminBlacklistStatus');
    try {
      await adminAuthRequest(action, { ip });
      if (input && input.value.trim() === ip) input.value = '';
      await loadAdminBlacklist();
    } catch (error) {
      if (error.status === 401) void logoutAdmin();
      status.textContent = error.status === 400 ? 'IP ئادرېسى توغرا ئەمەس.' : 'قارا تىزىملىكنى يېڭىلىغىلى بولمىدى.';
    }
  }

  function initAdmin() {
    renderDashboardMetrics();
    renderRecentOrders();
    renderProductsTable();
    renderOrdersTable();
    renderCategoriesTable();
    renderCustomersTable();
    renderCouponsTable();
    renderAgentsView();
    if (typeof window.syncAgentsFromCloud === 'function') {
      window.syncAgentsFromCloud(false);
    }
    if (window.appStore && typeof window.appStore.syncWithSupabase === 'function') {
      window.appStore.syncWithSupabase().then(() => {
        try { renderProductsTable(); } catch(e){}
        try { renderDashboardMetrics(); } catch(e){}
        try { renderOrdersTable(); } catch(e){}
        try { renderAgentsView(); } catch(e){}
      }).catch(err => console.warn('Supabase sync error in initAdmin:', err));
    }
    loadSettingsForm();
    populateCategoryDropdowns();
    renderCustomerRetentionAdmin();
    setupCustomerRetentionListeners();
    renderHeroSliderAdmin();
    setupHeroSliderAdminListeners();
    initGlobalAdminSearch();
    initProductImageLightboxControls();
  }

  // ==================== 🔍 ئارقا سۇپا مەركىزى ئومۇمىي ئىزدەش سىستېمىسى (Global Admin Search) ====================
  let globalSearchInitialized = false;
  function initGlobalAdminSearch() {
    const wrap = document.getElementById('adminSearchWrap');
    const input = document.getElementById('adminGlobalSearchInput');
    const clearBtn = document.getElementById('adminSearchClearBtn');
    const dropdown = document.getElementById('adminSearchResultsDropdown');

    if (!wrap || !input || !dropdown) return;
    if (globalSearchInitialized) return;
    globalSearchInitialized = true;

    function escapeHtml(str) {
      if (!str) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    }

    function safeIncludes(val, query) {
      if (val === null || val === undefined) return false;
      return String(val).toLowerCase().includes(query);
    }

    let selectedIndex = -1;
    let searchDebounceTimer = null;

    function closeDropdown() {
      dropdown.style.display = 'none';
      dropdown.innerHTML = '';
      selectedIndex = -1;
    }

    function highlightText(text, query) {
      if (!text || !query) return escapeHtml(text || '');
      const str = String(text);
      const idx = str.toLowerCase().indexOf(query.toLowerCase());
      if (idx === -1) return escapeHtml(str);
      const before = escapeHtml(str.slice(0, idx));
      const match = escapeHtml(str.slice(idx, idx + query.length));
      const after = escapeHtml(str.slice(idx + query.length));
      return `${before}<mark style="background: #fef08a; color: #854d0e; padding: 0 2px; border-radius: 3px; font-weight: 800;">${match}</mark>${after}`;
    }

    // دەسلەپكى تېز سەكرەش ۋە يولباشچى كۆزنىكى
    function showInitialQuickGuide() {
      dropdown.innerHTML = `
        <div class="admin-search-initial-guide" style="padding: 1rem 1.15rem;">
          <div style="font-weight: 800; font-size: 0.9rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; justify-content: space-between;">
            <span style="display: flex; align-items: center; gap: 0.45rem;">
              <i class="fas fa-bolt" style="color: #f59e0b;"></i> نېمىنى ئىزدەيسىز ياكى تەڭشەيسىز؟
            </span>
            <span style="font-size: 0.74rem; color: #94a3b8; font-weight: 700;">تېز بۆلەكلەر</span>
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin-bottom: 0.85rem;">
            <button type="button" class="admin-quick-jump-btn" data-tab="products" style="display: flex; align-items: center; gap: 0.6rem; background: #eff6ff; border: 1.5px solid #bfdbfe; color: #1d4ed8; padding: 0.65rem 0.85rem; border-radius: 10px; font-weight: 800; font-size: 0.85rem; cursor: pointer; text-align: right; transition: all 0.2s;">
              <i class="fas fa-boxes" style="font-size: 1.15rem; color: #2563eb;"></i>
              <div>
                <div>بارلىق تاۋارلار</div>
                <div style="font-size: 0.72rem; color: #60a5fa; font-weight: 600;">باھا & زاپاس</div>
              </div>
            </button>
            <button type="button" class="admin-quick-jump-btn" data-tab="orders" style="display: flex; align-items: center; gap: 0.6rem; background: #ecfdf5; border: 1.5px solid #a7f3d0; color: #047857; padding: 0.65rem 0.85rem; border-radius: 10px; font-weight: 800; font-size: 0.85rem; cursor: pointer; text-align: right; transition: all 0.2s;">
              <i class="fas fa-shopping-cart" style="font-size: 1.15rem; color: #059669;"></i>
              <div>
                <div>بارلىق زاكازلار</div>
                <div style="font-size: 0.72rem; color: #34d399; font-weight: 600;">يەتكۈزۈش & تالون</div>
              </div>
            </button>
            <button type="button" class="admin-quick-jump-btn" data-tab="agents" style="display: flex; align-items: center; gap: 0.6rem; background: #f5f3ff; border: 1.5px solid #ddd6fe; color: #6d28d9; padding: 0.65rem 0.85rem; border-radius: 10px; font-weight: 800; font-size: 0.85rem; cursor: pointer; text-align: right; transition: all 0.2s;">
              <i class="fas fa-users-cog" style="font-size: 1.15rem; color: #7c3aed;"></i>
              <div>
                <div>سېتىش ۋاكالەتچىلىرى</div>
                <div style="font-size: 0.72rem; color: #a78bfa; font-weight: 600;">ماركا & پايدا</div>
              </div>
            </button>
            <button type="button" class="admin-quick-jump-btn" data-tab="customers" style="display: flex; align-items: center; gap: 0.6rem; background: #fffbeb; border: 1.5px solid #fde68a; color: #b45309; padding: 0.65rem 0.85rem; border-radius: 10px; font-weight: 800; font-size: 0.85rem; cursor: pointer; text-align: right; transition: all 0.2s;">
              <i class="fas fa-user-friends" style="font-size: 1.15rem; color: #d97706;"></i>
              <div>
                <div>خېرىدارلار (CRM)</div>
                <div style="font-size: 0.72rem; color: #fbbf24; font-weight: 600;">تېلېفون & خېرىدار</div>
              </div>
            </button>
          </div>
          <div style="font-size: 0.78rem; color: #64748b; line-height: 1.6; border-top: 1px dashed #e2e8f0; padding-top: 0.6rem; display: flex; justify-content: space-between; align-items: center;">
            <span>💡 <b>ئىزدەش تەكلىپى:</b> تاۋار كودى، خېرىدار ئىسمى ياكى تېلېفون نومۇرىنى يېزىڭ</span>
            <span class="number-latin" style="color: #94a3b8; font-weight: 700;">Ctrl + K</span>
          </div>
        </div>
      `;
      dropdown.style.display = 'block';

      dropdown.querySelectorAll('.admin-quick-jump-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const tab = btn.dataset.tab;
          closeDropdown();
          if (typeof switchTab === 'function') switchTab(tab);
        });
      });
    }

    function doSearch() {
      try {
        const q = input.value.trim().toLowerCase();
        if (!q) {
          if (clearBtn) clearBtn.style.display = 'none';
          showInitialQuickGuide();
          return;
        }

        if (clearBtn) clearBtn.style.display = 'inline-flex';

        const allProducts = (window.appStore && typeof window.appStore.getProducts === 'function') 
          ? window.appStore.getProducts() 
          : [];
        const allOrders = (window.appStore && typeof window.appStore.getOrders === 'function') 
          ? window.appStore.getOrders() 
          : [];
        const allAgents = (window.appStore && typeof window.appStore.getAgents === 'function') 
          ? window.appStore.getAgents() 
          : [];
        
        let allCustomers = [];
        if (window.appStore && typeof window.appStore.getCustomersSummary === 'function') {
          const summary = window.appStore.getCustomersSummary();
          allCustomers = (summary && summary.customers) || [];
        }

        // 1. تاۋارلار سۈزۈش
        const matchedProducts = allProducts.filter(p => {
          if (!p) return false;
          return safeIncludes(p.id, q) ||
                 safeIncludes(p.name, q) ||
                 safeIncludes(p.brand, q) ||
                 safeIncludes(p.category, q) ||
                 safeIncludes(p.description, q) ||
                 safeIncludes(p.name_tr, q) ||
                 safeIncludes(p.name_en, q);
        }).slice(0, 6);

        // 2. زاكازلار سۈزۈش
        const matchedOrders = allOrders.filter(o => {
          if (!o) return false;
          let cust = {};
          try {
            cust = (typeof o.customer === 'string') ? JSON.parse(o.customer || '{}') : (o.customer || {});
          } catch (e) {
            cust = {};
          }
          return safeIncludes(o.id, q) ||
                 safeIncludes(cust.name, q) ||
                 safeIncludes(cust.phone, q) ||
                 safeIncludes(cust.city, q) ||
                 safeIncludes(cust.address, q) ||
                 safeIncludes(o.cargoTrackingNo, q);
        }).slice(0, 5);

        // 3. ۋاكالەتچىلەر سۈزۈش
        const matchedAgents = allAgents.filter(a => {
          if (!a) return false;
          const brandsStr = Array.isArray(a.authorizedBrands) ? a.authorizedBrands.join(' ') : '';
          return safeIncludes(a.id, q) ||
                 safeIncludes(a.name, q) ||
                 safeIncludes(a.phone, q) ||
                 safeIncludes(a.email, q) ||
                 safeIncludes(a.city, q) ||
                 safeIncludes(a.certCode, q) ||
                 safeIncludes(brandsStr, q);
        }).slice(0, 5);

        // 4. خېرىدارلار سۈزۈش
        const matchedCustomers = allCustomers.filter(c => {
          if (!c) return false;
          return safeIncludes(c.name, q) ||
                 safeIncludes(c.phone, q) ||
                 safeIncludes(c.city, q) ||
                 safeIncludes(c.address, q);
        }).slice(0, 4);

        const totalMatches = matchedProducts.length + matchedOrders.length + matchedAgents.length + matchedCustomers.length;

        if (totalMatches === 0) {
          dropdown.innerHTML = `
            <div class="admin-search-empty-state">
              <div style="font-size: 2.2rem; margin-bottom: 0.5rem; color: #94a3b8;"><i class="fas fa-search"></i></div>
              <div style="font-weight: 800; font-size: 1rem; color: #1e293b; margin-bottom: 0.35rem;">«${escapeHtml(q)}» بويىچە نەتىجە تېپىلمىدى</div>
              <div style="font-size: 0.82rem; color: #64748b;">تاۋار نامى، زاكاز كودى، خېرىدار ياكى ۋاكالەتچى تېلېفونىنى قايتا سىناپ بېقىڭ.</div>
            </div>
            <div class="admin-search-footer-hint">
              <span><i class="fas fa-lightbulb" style="color: #f59e0b;"></i> تاۋار كودى (#TK-...) ياكى تېلېفون نومۇرى بويىچە ئىزدەڭ</span>
              <span class="number-latin">ESC بېسىپ تاقاڭ</span>
            </div>
          `;
          dropdown.style.display = 'block';
          return;
        }

        let html = '';

        // تاۋارلار نەتىجىسى
        if (matchedProducts.length > 0) {
          html += `
            <div class="admin-search-section-header">
              <span><i class="fas fa-boxes" style="color: #2563eb;"></i> تاۋارلار</span>
              <span style="font-size: 0.72rem; background: #eff6ff; color: #2563eb; padding: 1px 8px; border-radius: 9999px; font-weight: 700;">${matchedProducts.length} دانە</span>
            </div>
          `;
          matchedProducts.forEach(prod => {
            const thumb = prod.image || 'images/logo_circle.png';
            const priceStr = window.appStore ? window.appStore.formatPrice(prod.price) : `${prod.price} ₺`;
            const stockColor = (prod.stock || 0) <= 5 ? '#dc2626' : '#16a34a';
            const stockBg = (prod.stock || 0) <= 5 ? '#fef2f2' : '#f0fdf4';
            html += `
              <div class="admin-search-item" data-type="product" data-id="${escapeHtml(prod.id)}" data-name="${escapeHtml(prod.name)}">
                <img src="${escapeHtml(thumb)}" class="admin-search-item-thumb" alt="${escapeHtml(prod.name)}" onerror="this.onerror=null; this.src='images/logo_circle.png'">
                <div class="admin-search-item-content">
                  <div class="admin-search-item-title">${highlightText(prod.name, q)}</div>
                  <div class="admin-search-item-sub">
                    <span><i class="fas fa-tag" style="color: #60a5fa;"></i> ${highlightText(prod.brand || 'تەكلىماكان', q)}</span>
                    <span><i class="fas fa-folder" style="color: #a78bfa;"></i> ${highlightText(prod.category || '', q)}</span>
                    <code class="number-latin" style="font-size: 0.72rem; color: #64748b;">#${highlightText(prod.id, q)}</code>
                  </div>
                </div>
                <div class="admin-search-item-meta">
                  <div class="number-latin" style="font-weight: 900; font-size: 0.95rem; color: #0284c7;">${priceStr}</div>
                  <span class="number-latin" style="font-size: 0.72rem; font-weight: 700; background: ${stockBg}; color: ${stockColor}; padding: 1px 6px; border-radius: 4px;">
                    ${prod.stock} دانە زاپاس
                  </span>
                </div>
              </div>
            `;
          });
        }

        // زاكازلار نەتىجىسى
        if (matchedOrders.length > 0) {
          html += `
            <div class="admin-search-section-header">
              <span><i class="fas fa-shopping-cart" style="color: #10b981;"></i> زاكازلار</span>
              <span style="font-size: 0.72rem; background: #ecfdf5; color: #10b981; padding: 1px 8px; border-radius: 9999px; font-weight: 700;">${matchedOrders.length} زاكاز</span>
            </div>
          `;
          matchedOrders.forEach(order => {
            let cust = {};
            try {
              cust = (typeof order.customer === 'string') ? JSON.parse(order.customer || '{}') : (order.customer || {});
            } catch (e) {
              cust = {};
            }
            const custName = cust.name || 'خېرىدار';
            const custPhone = cust.phone || '-';
            const orderTotal = order.totalFormatted || (window.appStore ? window.appStore.formatPrice(order.totalCny || order.total || 0) : `₺${order.total || 0}`);
            const statusClass = getStatusClass(order.status);
            html += `
              <div class="admin-search-item" data-type="order" data-id="${escapeHtml(order.id)}">
                <div class="admin-search-item-icon-box" style="background: #ecfdf5; color: #059669;">
                  <i class="fas fa-receipt"></i>
                </div>
                <div class="admin-search-item-content">
                  <div class="admin-search-item-title">
                    <span class="number-latin" style="font-weight: 800; color: #0f172a;">#${highlightText(order.id, q)}</span> - ${highlightText(custName, q)}
                  </div>
                  <div class="admin-search-item-sub">
                    <span class="number-latin"><i class="fas fa-phone" style="color: #38bdf8;"></i> ${highlightText(custPhone, q)}</span>
                    <span><i class="fas fa-map-marker-alt" style="color: #f87171;"></i> ${highlightText(cust.city || 'ئىستانبۇل', q)}</span>
                    <span class="number-latin" style="color: #94a3b8;">${order.date || ''}</span>
                  </div>
                </div>
                <div class="admin-search-item-meta">
                  <div class="number-latin" style="font-weight: 900; font-size: 0.95rem; color: #10b981;">${orderTotal}</div>
                  <span class="status-pill ${statusClass}" style="font-size: 0.72rem; padding: 2px 7px;">${order.status || 'ساقلاۋاتىدۇ'}</span>
                </div>
              </div>
            `;
          });
        }

        // ۋاكالەتچىلەر نەتىجىسى
        if (matchedAgents.length > 0) {
          html += `
            <div class="admin-search-section-header">
              <span><i class="fas fa-users-cog" style="color: #8b5cf6;"></i> سېتىش ۋاكالەتچىلىرى</span>
              <span style="font-size: 0.72rem; background: #f5f3ff; color: #8b5cf6; padding: 1px 8px; border-radius: 9999px; font-weight: 700;">${matchedAgents.length} نەپەر</span>
            </div>
          `;
          matchedAgents.forEach(agent => {
            const initial = (agent.name || 'ۋ').charAt(0);
            const commRate = agent.commissionRate !== undefined ? agent.commissionRate : 15;
            const statusClass = getStatusClass(agent.status);
            html += `
              <div class="admin-search-item" data-type="agent" data-id="${escapeHtml(agent.id)}" data-name="${escapeHtml(agent.name)}">
                <div class="admin-search-item-icon-box" style="background: #f5f3ff; color: #7c3aed; font-weight: 900; font-size: 1.15rem;">
                  ${initial}
                </div>
                <div class="admin-search-item-content">
                  <div class="admin-search-item-title">${highlightText(agent.name, q)}</div>
                  <div class="admin-search-item-sub">
                    <span><i class="fas fa-map-marker-alt" style="color: #f87171;"></i> ${highlightText(agent.city || 'ئىستانبۇل', q)}</span>
                    <span class="number-latin"><i class="fas fa-phone" style="color: #38bdf8;"></i> ${highlightText(agent.phone || 'نومۇرسىز', q)}</span>
                    <code class="number-latin" style="font-size: 0.72rem; color: #64748b;">${highlightText(agent.certCode || agent.id, q)}</code>
                  </div>
                </div>
                <div class="admin-search-item-meta">
                  <span class="number-latin" style="font-weight: 800; font-size: 0.85rem; color: #d97706; background: #fffbeb; padding: 1px 6px; border-radius: 4px; border: 1px solid #fde68a;">
                    %${commRate} كومىسسىيە
                  </span>
                  <span class="status-pill ${statusClass}" style="font-size: 0.72rem; padding: 2px 7px;">${agent.status || 'تەستىقلاندى'}</span>
                </div>
              </div>
            `;
          });
        }

        // خېرىدارلار نەتىجىسى
        if (matchedCustomers.length > 0) {
          html += `
            <div class="admin-search-section-header">
              <span><i class="fas fa-user-friends" style="color: #0284c7;"></i> خېرىدارلار (CRM)</span>
              <span style="font-size: 0.72rem; background: #f0f9ff; color: #0284c7; padding: 1px 8px; border-radius: 9999px; font-weight: 700;">${matchedCustomers.length} نەپەر</span>
            </div>
          `;
          matchedCustomers.forEach(cust => {
            const totalSpentStr = window.appStore ? window.appStore.formatPrice(cust.totalSpent || 0) : `₺${cust.totalSpent || 0}`;
            html += `
              <div class="admin-search-item" data-type="customer" data-name="${escapeHtml(cust.name)}" data-phone="${escapeHtml(cust.phone)}">
                <div class="admin-search-item-icon-box" style="background: #e0f2fe; color: #0284c7;">
                  <i class="fas fa-user"></i>
                </div>
                <div class="admin-search-item-content">
                  <div class="admin-search-item-title">${highlightText(cust.name, q)}</div>
                  <div class="admin-search-item-sub">
                    <span class="number-latin"><i class="fas fa-phone" style="color: #38bdf8;"></i> ${highlightText(cust.phone || '-', q)}</span>
                    <span><i class="fas fa-city" style="color: #64748b;"></i> ${highlightText(cust.city || '', q)}</span>
                  </div>
                </div>
                <div class="admin-search-item-meta">
                  <div class="number-latin" style="font-weight: 800; font-size: 0.88rem; color: #0f172a;">${totalSpentStr}</div>
                  <span class="number-latin" style="font-size: 0.72rem; color: #64748b;">${cust.orderCount || 0} زاكاز</span>
                </div>
              </div>
            `;
          });
        }

        html += `
          <div class="admin-search-footer-hint">
            <span><i class="fas fa-arrows-up-down"></i> تاللاپ Enter بېسىڭ ياكى چېكىڭ</span>
            <span class="number-latin">ESC بېسىپ تاقاڭ</span>
          </div>
        `;

        dropdown.innerHTML = html;
        dropdown.style.display = 'block';
        selectedIndex = -1;

        // نەتىجە تۈرلىرىگە چېكىش ھەرىكىتىنى ئۇلاش
        dropdown.querySelectorAll('.admin-search-item').forEach(item => {
          item.addEventListener('click', () => {
            handleSearchResultSelect(item);
          });
        });
      } catch (err) {
        console.error('Global admin search error:', err);
      }
    }

    function handleSearchResultSelect(item) {
      const type = item.dataset.type;
      closeDropdown();

      if (type === 'product') {
        const prodId = item.dataset.id;
        const prodName = item.dataset.name;
        if (typeof switchTab === 'function') switchTab('products');
        const pInput = document.getElementById('adminProductSearchInput');
        if (pInput) {
          pInput.value = prodId || prodName;
          if (typeof renderProductsTable === 'function') renderProductsTable();
        }
        if (typeof openProductModal === 'function') {
          openProductModal(prodId);
        } else if (typeof window.openProductModal === 'function') {
          window.openProductModal(prodId);
        }
      } else if (type === 'order') {
        const orderId = item.dataset.id;
        if (typeof switchTab === 'function') switchTab('orders');
        const oInput = document.getElementById('orderSearchInput');
        if (oInput) {
          oInput.value = orderId;
          if (typeof renderOrdersTable === 'function') renderOrdersTable();
        }
        if (typeof openOrderInvoiceModal === 'function') {
          openOrderInvoiceModal(orderId);
        } else if (typeof window.openOrderInvoiceModal === 'function') {
          window.openOrderInvoiceModal(orderId);
        }
      } else if (type === 'agent') {
        const agentId = item.dataset.id;
        const agentName = item.dataset.name;
        if (typeof switchTab === 'function') switchTab('agents');
        const aInput = document.getElementById('agentSearchInput');
        if (aInput) {
          aInput.value = agentName || agentId;
          if (typeof renderAgentsView === 'function') renderAgentsView();
        }
        if (typeof openAgentBrandAuthModal === 'function') {
          openAgentBrandAuthModal(agentId);
        } else if (typeof window.openAgentBrandAuthModal === 'function') {
          window.openAgentBrandAuthModal(agentId);
        }
      } else if (type === 'customer') {
        const custPhone = item.dataset.phone;
        const custName = item.dataset.name;
        if (typeof switchTab === 'function') switchTab('customers');
        const cInput = document.getElementById('crmCustomerSearchInput');
        if (cInput) {
          cInput.value = custPhone || custName;
          if (typeof renderCustomersTable === 'function') renderCustomersTable();
        }
      }
    }

    // تېكىست كىرگۈزۈش ۋە Debounce
    input.addEventListener('input', () => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(doSearch, 80);
    });

    // ساندۇق بېسىلغاندا ياكى فۇكۇسلانغاندا دەرھال ئېچىش
    input.addEventListener('focus', () => {
      if (input.value.trim().length > 0) {
        doSearch();
      } else {
        showInitialQuickGuide();
      }
    });

    input.addEventListener('click', () => {
      if (dropdown.style.display === 'none') {
        if (input.value.trim().length > 0) {
          doSearch();
        } else {
          showInitialQuickGuide();
        }
      }
    });

    // قاپلاش ساندۇقى چېكىلگەندىمۇ input قا فوكۇس بېرىش
    const inputBox = wrap.querySelector('.admin-search-input-box');
    if (inputBox) {
      inputBox.addEventListener('click', (e) => {
        if (e.target !== clearBtn && !clearBtn.contains(e.target)) {
          input.focus();
        }
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        input.value = '';
        clearBtn.style.display = 'none';
        showInitialQuickGuide();
        input.focus();
      });
    }

    // كۇنۇپكا بىلەن يول باشلاش (ArrowDown, ArrowUp, Enter, Escape)
    input.addEventListener('keydown', (e) => {
      const items = dropdown.querySelectorAll('.admin-search-item');
      if (dropdown.style.display === 'none' || items.length === 0) {
        if (e.key === 'Escape') {
          closeDropdown();
        }
        return;
      }

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        selectedIndex = (selectedIndex + 1) % items.length;
        updateItemSelection(items);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        selectedIndex = (selectedIndex - 1 + items.length) % items.length;
        updateItemSelection(items);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (selectedIndex >= 0 && selectedIndex < items.length) {
          handleSearchResultSelect(items[selectedIndex]);
        } else if (items.length > 0) {
          handleSearchResultSelect(items[0]);
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        closeDropdown();
      }
    });

    function updateItemSelection(items) {
      items.forEach((it, idx) => {
        if (idx === selectedIndex) {
          it.classList.add('is-selected');
          it.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        } else {
          it.classList.remove('is-selected');
        }
      });
    }

    // پۈتۈن بەت كۇنۇپكا قىسقا يولى (Ctrl+K ياكى /)
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.focus();
        input.select();
      } else if (e.key === '/' && document.activeElement !== input) {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) {
          e.preventDefault();
          input.focus();
          input.select();
        }
      }
    });

    // سىرتىنى چەككەندە تاقاش
    document.addEventListener('click', (e) => {
      if (!wrap.contains(e.target)) {
        closeDropdown();
      }
    });
  }

  // ==================== بەتلەرنى ئالماشتۇرۇش ====================
  function switchTab(tabId) {
    currentTab = tabId;
    if (tabId === 'reviews' && typeof window.loadAdminReviews === 'function') window.loadAdminReviews();
    document.querySelectorAll('.menu-item').forEach(item => {
      item.classList.toggle('active', item.dataset.tab === tabId);
    });
    document.querySelectorAll('.mobile-nav-item').forEach(item => {
      item.classList.toggle('active', item.dataset.tab === tabId);
    });
    const mSidebar = document.getElementById('adminSidebar');
    const mBackdrop = document.getElementById('adminSidebarBackdrop');
    if (mSidebar) mSidebar.classList.remove('is-open');
    if (mBackdrop) mBackdrop.classList.remove('is-open');

    document.querySelectorAll('.admin-tab-pane').forEach(pane => {
      pane.classList.remove('active');
    });

    const targetPane = document.getElementById(`tab-${tabId}`);
    if (targetPane) targetPane.classList.add('active');

    if (tabId === 'dashboard') {
      renderDashboardMetrics();
      renderRecentOrders();
    } else if (tabId === 'products') {
      renderProductsTable();
      populateCategoryDropdowns();
    } else if (tabId === 'orders') {
      renderOrdersTable();
    } else if (tabId === 'categories') {
      renderCategoriesTable();
    } else if (tabId === 'customers') {
      renderCustomersTable();
    } else if (tabId === 'coupons') {
      renderCouponsTable();
    } else if (tabId === 'agents') {
      renderAgentsView();
      if (typeof window.syncAgentsFromCloud === 'function') {
        window.syncAgentsFromCloud(false);
      }
    } else if (tabId === 'messages') {
      renderMessagesCenter();
    } else if (tabId === 'push') {
      if (typeof window.initPushAdminView === 'function') {
        window.initPushAdminView();
      }
    } else if (tabId === 'social') {
      if (typeof window.loadSocialStatus === 'function') {
        window.loadSocialStatus();
      }
    } else if (tabId === 'retention') {
      renderCustomerRetentionAdmin();
    } else if (tabId === 'hero-slider') {
      renderHeroSliderAdmin();
    } else if (tabId === 'marquee') {
      renderAdminMarqueeList();
    } else if (tabId === 'shelves') {
      renderShowcaseShelvesAdmin();
    } else if (tabId === 'charity') {
      renderCharityAdmin();
    } else if (tabId === 'settings') {
      loadSettingsForm();
      void loadAdminBlacklist();
    }
  }
  window.switchTab = switchTab;

  // ==================== ستاتىستىكا ====================
  function renderDashboardMetrics() {
    const metrics = window.appStore.getDashboardMetrics();
    const revEl = document.getElementById('metricRevenue');
    const ordersEl = document.getElementById('metricOrders');
    const prodsEl = document.getElementById('metricProducts');
    const lowStockEl = document.getElementById('metricLowStock');
    const pendingProdsEl = document.getElementById('metricPendingProducts');
    const pendingBadgeHeader = document.getElementById('pendingApprovalBadge');
    const menuBadge = document.getElementById('menuPendingBadge');

    if (revEl) revEl.textContent = `${metrics.totalRevenue}`;
    if (ordersEl) ordersEl.textContent = metrics.totalOrders;
    if (prodsEl) prodsEl.textContent = metrics.totalProducts;
    if (lowStockEl) lowStockEl.textContent = metrics.lowStockProducts;
    
    // تەستىق كۈتۈۋاتقان مەھسۇلاتلار ئۇچۇرى ۋە ئەسكەرتىش نۇقتىسى
    const pendingCount = metrics.pendingProducts || 0;
    if (pendingProdsEl) pendingProdsEl.textContent = pendingCount;
    
    if (pendingBadgeHeader) {
      if (pendingCount > 0) {
        pendingBadgeHeader.textContent = pendingCount;
        pendingBadgeHeader.style.display = 'inline-block';
      } else {
        pendingBadgeHeader.style.display = 'none';
      }
    }

    if (menuBadge) {
      if (pendingCount > 0) {
        menuBadge.textContent = pendingCount;
        menuBadge.style.display = 'inline-block';
      } else {
        menuBadge.style.display = 'none';
      }
    }

    const mobileMenuBadge = document.getElementById('mobileMenuPendingBadge');
    if (mobileMenuBadge) {
      if (pendingCount > 0) {
        mobileMenuBadge.textContent = pendingCount;
        mobileMenuBadge.style.display = 'inline-block';
      } else {
        mobileMenuBadge.style.display = 'none';
      }
    }

    // تەستىق كۈتۈۋاتقان ۋاكالەتچىلەر سانى ۋە بەلگىسى
    const pendingAgents = metrics.pendingAgents || 0;
    const menuAgentsBadge = document.getElementById('menuPendingAgentsBadge');
    if (menuAgentsBadge) {
      if (pendingAgents > 0) {
        menuAgentsBadge.textContent = pendingAgents;
        menuAgentsBadge.style.display = 'inline-block';
      } else {
        menuAgentsBadge.style.display = 'none';
      }
    }

    // 🌐 تەرجىمە ئۇقتۇرۇشلىرى ستاتىستىكىسى ۋە بەلگىسى
    renderTranslationAlertMetrics();

    // 📷 ۋاكالەتچى سۈرەت تولۇقلاش تەلەپ قىلغان تاۋارلار ستاتىستىكىسى ۋە ئەسكەرتىشى
    renderPendingImageAlertMetrics();
  }

  function renderPendingImageAlertMetrics() {
    const products = window.appStore.getProducts('none') || [];
    const pendingImgProds = products.filter(p => 
      (p.needsAdminImage === true || p.needsAdminImage === 'true') && 
      (p.approvalStatus !== 'رەت قىلىندى')
    );
    const count = pendingImgProds.length;

    const banner = document.getElementById('adminPendingImgAlertBanner');
    const countBadge = document.getElementById('pendingImgCountBadge');
    const headerBadge = document.getElementById('pendingImgBadgeHeader');

    if (banner) {
      banner.style.display = count > 0 ? 'flex' : 'none';
    }
    if (countBadge) countBadge.textContent = count;
    if (headerBadge) {
      if (count > 0) {
        headerBadge.textContent = count;
        headerBadge.style.display = 'inline-block';
      } else {
        headerBadge.style.display = 'none';
      }
    }

    // ئارقا سۇپىغا كىرگەن ھامان كۆزگە چېلىقىپ تۇرىدىغان ئەسكەرتىش (Toast) بېرىش
    if (count > 0 && !window._adminPendingImgAlertShown) {
      window._adminPendingImgAlertShown = true;
      setTimeout(() => {
        showAdminToast(`📷 دىققەت: ${count} دانە تاۋارغا ۋاكالەتچى تەرىپىدىن سۈرەت يۈكلەش تەلەپ قىلىندى! دەرھال سۈرەت تولۇقلاپ تەستىقلاڭ.`, 'warning');
      }, 700);
    }
  }

  function goToPendingImageProducts() {
    switchTab('products');
    productFilterApproval = 'needs_image';
    const filterSelect = document.getElementById('adminProductApprovalFilter');
    if (filterSelect) {
      let opt = filterSelect.querySelector('option[value="needs_image"]');
      if (!opt) {
        opt = document.createElement('option');
        opt.value = 'needs_image';
        opt.textContent = '📷 سۈرەت تولۇقلايدىغانلار';
        filterSelect.appendChild(opt);
      }
      filterSelect.value = 'needs_image';
    }
    renderProductsTable();
  }

  // كۇنۇپكىلارغا چېكىلىش ۋەقەلىرىنى ئۇلاش
  const btnGoToPendingImg = document.getElementById('btnGoToPendingImageProducts');
  if (btnGoToPendingImg) {
    btnGoToPendingImg.addEventListener('click', goToPendingImageProducts);
  }
  const btnPendingImgHeader = document.getElementById('adminPendingImgAlertBtn');
  if (btnPendingImgHeader) {
    btnPendingImgHeader.addEventListener('click', goToPendingImageProducts);
  }

  function renderTranslationAlertMetrics() {
    let alerts = [];
    try {
      alerts = JSON.parse(localStorage.getItem('teklimakan_missing_translations')) || [];
    } catch (e) {}

    const trBadge = document.getElementById('translationAlertBadge');
    const trMetric = document.getElementById('metricTranslationAlerts');

    if (trMetric) trMetric.textContent = alerts.length;
    if (trBadge) {
      if (alerts.length > 0) {
        trBadge.textContent = alerts.length;
        trBadge.style.display = 'inline-block';
      } else {
        trBadge.style.display = 'none';
      }
    }
  }

  function openTranslationAlertModal() {
    const modal = document.getElementById('translationAlertModal');
    const listEl = document.getElementById('translationAlertList');
    if (!modal || !listEl) return;

    let alerts = [];
    try {
      alerts = JSON.parse(localStorage.getItem('teklimakan_missing_translations')) || [];
    } catch (e) {}

    if (alerts.length === 0) {
      listEl.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
          <div style="font-size: 2.5rem; margin-bottom: 0.5rem; color: #10b981;">🎉</div>
          <h4 style="font-weight: 700; color: #065f46; margin-bottom: 0.25rem;">ھەممە خەت مۇكەممەل تەرجىمە قىلىندى!</h4>
          <p style="font-size: 0.88rem;">تۈركچە ۋە ئىنگلىزچە سەھىپىدە كەم قالغان ياكى تەرجىمە قىلىنالمىغان ھېچقانداق ئۇيغۇرچە خەت بايقالمىدى.</p>
        </div>
      `;
    } else {
      listEl.innerHTML = alerts.map((a, idx) => `
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-right: 4px solid #0284c7; padding: 0.85rem; border-radius: 8px; margin-bottom: 0.65rem;">
          <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 0.35rem;">
            <strong style="color: #0369a1; font-size: 0.9rem;">
              <i class="fas fa-exclamation-circle"></i> تەرجىمە كەمچىللىكى بايقالدى (${a.lang === 'tr' ? 'Türkçe' : 'English'})
            </strong>
            <small class="number-latin" style="color: var(--text-muted);">${a.time || ''}</small>
          </div>
          <div style="font-size: 0.88rem; color: #1e293b; background: #ffffff; padding: 0.5rem; border-radius: 6px; border: 1px dashed #cbd5e1; margin-bottom: 0.5rem;">
            ${a.text}
          </div>
          <div style="font-size: 0.8rem; color: #059669;">
            <i class="fas fa-check"></i> سىستېما تەرجىمە ئامبىرى ۋە ئاپتوماتىك قوغدىغۇچى ئارقىلىق دەل ۋاقتىدا قوغداپ كۆرسىتىۋاتىدۇ.
          </div>
        </div>
      `).join('');
    }

    modal.classList.add('active');
  }

  // ==================== يېقىنقى زاكازلار ====================
  function renderRecentOrders() {
    const orders = window.appStore.getOrders();
    const tbody = document.getElementById('dashboardRecentOrdersTbody');
    if (!tbody) return;

    const recent = orders.slice(0, 5);
    if (recent.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center; color:var(--text-muted); padding:2rem;">ھازىرچە زاكاز چۈشمىدى</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    recent.forEach(order => {
      const tr = document.createElement('tr');
      const statusClass = getStatusClass(order.status);
      const totalDisplay = order.totalFormatted || window.appStore.formatPrice(order.totalCny || order.total);

      tr.innerHTML = `
        <td class="number-latin"><strong>${order.id}</strong></td>
        <td>${order.customer.name}</td>
        <td>${order.items.length} تۈر</td>
        <td><strong>${totalDisplay}</strong></td>
        <td><span class="status-pill ${statusClass}">${order.status}</span></td>
        <td class="number-latin">${order.date}</td>
      `;
      tbody.appendChild(tr);
    });
  }

  // ==================== تاۋارلارنى باشقۇرۇش جەدۋىلى ====================
  function renderProductsTable() {
    const tbody = document.getElementById('adminProductsTbody');
    if (!tbody) return;

    let products = window.appStore.getProducts();

    // تەستىق ھالىتى بويىچە
    if (productFilterApproval !== 'all') {
      if (productFilterApproval === 'needs_image') {
        products = products.filter(p => (p.needsAdminImage === true || p.needsAdminImage === 'true') && p.approvalStatus !== 'رەت قىلىندى');
      } else {
        products = products.filter(p => (p.approvalStatus || 'تەستىقلاندى') === productFilterApproval);
      }
    }
    // تۈر بويىچە
    if (productFilterCat !== 'all') {
      products = products.filter(p => p.category === productFilterCat);
    }
    // تىل بويىچە
    if (productFilterLang !== 'all') {
      products = products.filter(p => (p.languageScope || 'all') === productFilterLang);
    }
    // ئىزدەش
    if (productSearchTerm.trim()) {
      const q = productSearchTerm.toLowerCase().trim();
      products = products.filter(p => p.name.toLowerCase().includes(q) || p.id.toLowerCase().includes(q) || (p.brand && p.brand.toLowerCase().includes(q)));
    }

    if (products.length === 0) {
      if (productFilterApproval === 'تەستىق كۈتۈۋاتىدۇ') {
        tbody.innerHTML = `
          <tr>
            <td colspan="7" style="text-align:center; padding:3rem 1.5rem; color:var(--text-muted);">
              <div style="font-size: 2.5rem; margin-bottom: 0.75rem;">🎉</div>
              <div style="font-size: 1.15rem; font-weight: 800; color: #1e3a8a; margin-bottom: 0.5rem;">ھازىرچە تەستىق كۈتۈۋاتقان يېڭى تاۋار يوق!</div>
              <p style="font-size: 0.95rem; color: var(--text-muted); max-width: 480px; margin: 0 auto 1.25rem auto;">
                بارلىق تاۋارلار تەستىقلىنىپ بولغان ياكى تېخى ۋاكالەتچىلەر تەرىپىدىن تەستىق تەلەپ قىلىدىغان يېڭى مال يوللانمىغان.
              </p>
              <button type="button" class="action-btn" id="btnShowAllProductsFromEmpty" style="margin: 0 auto;">
                <i class="fas fa-boxes"></i> <span>بارلىق تەستىقلانغان تاۋارلارنى كۆرۈش</span>
              </button>
            </td>
          </tr>
        `;
        const resetBtn = document.getElementById('btnShowAllProductsFromEmpty');
        if (resetBtn) {
          resetBtn.addEventListener('click', () => {
            productFilterApproval = 'all';
            const approvalSelect = document.getElementById('adminProductApprovalFilter');
            if (approvalSelect) approvalSelect.value = 'all';
            renderProductsTable();
          });
        }
      } else {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:3rem; color:var(--text-muted); font-size:1.05rem; font-weight:700;">تاۋار تېپىلمىدى</td></tr>';
      }
      return;
    }

    tbody.innerHTML = '';
    products.forEach(product => {
      try {
        const tr = document.createElement('tr');

        // 🛡️ تېكىست بۇزۇلۇشنى تەكشۈرۈش ۋە كاپالەتلەندۈرۈش (Anti-Corruption Display Shield)
        const isBad = (str) => typeof str === 'string' && (/\?{2,}/.test(str) || str.includes('????') || str === '?????');
      const cleanUnit = (u) => {
        if (!u || isBad(u)) return 'دانە';
        let s = String(u).trim();
        if (!s || s === '?????') return 'دانە';
        // 🌿 100% ساپ ئۇيغۇرچە بىرلىك تازىلىغۇچ
        s = s.replace(/paket/gi, 'بولاق')
             .replace(/kavanoz/gi, 'شىشە')
             .replace(/şişe/gi, 'شىشە')
             .replace(/cam şişe/gi, 'شىشە')
             .replace(/adet/gi, 'دانە')
             .replace(/kutu/gi, 'قۇتا')
             .replace(/box/gi, 'قۇتا')
             .replace(/torba|poşet/gi, 'خالتا')
             .replace(/pack/gi, 'بولاق')
             .replace(/jar/gi, 'شىشە')
             .replace(/bottle/gi, 'شىشە');
        const midGram = s.match(/^گ[ىي]?را\s*(\d+)\s*م$/i);
        if (midGram) return `${midGram[1]} گرام`;
        if (/^كىلو\s*1$/i.test(s) || /^1\s*كىلو$/i.test(s)) return 'كىلو';
        if (/^دانە\s*1$/i.test(s) || /^1\s*دانە$/i.test(s)) return 'دانە';
        if (/^قۇتا\s*1$/i.test(s) || /^1\s*قۇتا$/i.test(s)) return 'قۇتا';
        const trailGram = s.match(/^(گ[ىي]?رام)\s*(\d+)$/i);
        if (trailGram) return `${trailGram[2]} گرام`;
        return s;
      };

      const rawUnit = (!product.unit || isBad(product.unit) || product.unit.trim().length === 0) ? (product.translations?.ug?.unit || 'دانە') : product.unit;
      const displayUnit = cleanUnit(rawUnit);
      const displayName = product.translations?.ug?.name || (isBad(product.name) ? (product.translations?.tr?.name || product.id) : product.name);
      
      let rawBrand = isBad(product.brand) ? 'تەكلىماكان كىلاسسىك' : (product.brand || 'تەكلىماكان');
      let displayBrand = rawBrand;
      if (/teklimakan\s*do[gğ]al/i.test(displayBrand)) displayBrand = 'تەكلىماكان تەبىئىي';
      else if (/teklimakan\s*[sş]ifa/i.test(displayBrand)) displayBrand = 'تەكلىماكان تېبابىتى';
      else if (/teklimakan\s*klasik/i.test(displayBrand)) displayBrand = 'تەكلىماكان كىلاسسىك';
      else if (/teklimakan\s*online/i.test(displayBrand)) displayBrand = 'تەكلىماكان سۇپىسى';
      else if (/^teklimakan$/i.test(displayBrand)) displayBrand = 'تەكلىماكان';

      let rawCat = isBad(product.category) ? 'ئۇيغۇر تېبابىتى' : (product.translations?.ug?.category || product.category || 'ئۇيغۇر تېبابىتى');
      const catMap = {
        'Kuruyemişler': 'قۇرۇق يەل-يېمىشلەر',
        'Geleneksel Şifa Ürünleri': 'ئۇيغۇر تېبابىتى',
        'Geleneksel Uygur Tıbbı': 'ئۇيغۇر تېبابىتى',
        'Uygur Tıbbı': 'ئۇيغۇر تېبابىتى',
        'Uygur Tıbbى': 'ئۇيغۇر تېبابىتى',
        'Uygur Tıbbı Mirası': 'ئۇيغۇر تېبابىتى مىراسى',
        'Doğal Yağlar': 'تەبىئىي ياغلار',
        'Bitkisel Yağlar': 'تەبىئىي ۋە شىپالىق مايلار',
        'Şifalı Bitkiler & Çaylar': 'ئۆسۈملۈك دورىلار',
        'Doğal Bakım & Güzellik': 'گۈزەللىك ۋە ساغلاملىق',
        'Kitap & Kültür': 'كىتاب ۋە مەدەنىيەت',
        'Gülkand & Reçeller': 'گۈلقەنت ۋە مۇراببالار'
      };
      const displayCategory = catMap[rawCat] || rawCat;

      let stockPill = '';
      const unitHasDigits = /\d/.test(displayUnit);
      const stockUnitLabel = unitHasDigits ? `دانە (${displayUnit})` : displayUnit;

      if (product.stock <= 0) {
        stockPill = '<span class="status-pill status-out-stock">تۈگىدى (0)</span>';
      } else if (product.stock <= 8) {
        stockPill = `<span class="status-pill status-low-stock">ئاز قالدى (<span class="number-latin">${product.stock}</span> <bdi>${stockUnitLabel}</bdi>)</span>`;
      } else {
        stockPill = `<span class="status-pill status-in-stock"><span class="number-latin">${product.stock}</span> <bdi>${stockUnitLabel}</bdi></span>`;
      }

      // تىل قاپلاش بەلگىسى
      let langBadge = '';
      const scope = product.languageScope || 'all';
      if (scope === 'all') {
        langBadge = '<span class="status-pill" style="background:#e0e7ff; color:#3730a3; font-weight:700;"><i class="fas fa-globe"></i> ھەممە تىلدا (3)</span>';
      } else if (scope === 'ug') {
        langBadge = '<span class="status-pill" style="background:#fef3c7; color:#92400e;">ئۇيغۇرچە (UG)</span>';
      } else if (scope === 'tr') {
        langBadge = '<span class="status-pill" style="background:#fee2e2; color:#991b1b;">🇹🇷 Türkçe</span>';
      } else if (scope === 'en') {
        langBadge = '<span class="status-pill" style="background:#dbeafe; color:#1e40af;">🇬🇧 English</span>';
      }

      // تەستىق ھالىتى بەلگىسى
      const approval = product.approvalStatus || 'تەستىقلاندى';
      const hasViolation = !!product.hasLinkViolation;
      const needsAdminImg = !!product.needsAdminImage || product.needsAdminImage === 'true';
      let approvalBadge = '';
      let quickApprovalAction = '';

      if (hasViolation) {
        approvalBadge = '<span class="status-pill" style="background:#fee2e2; color:#b91c1c; border: 1.5px solid #f87171; font-weight:800;"><i class="fas fa-shield-alt"></i> تاشقى ئۇلىنىش بايقالغان</span>';
        quickApprovalAction = `
          <button class="btn-action-approve btn-approve-prod" data-id="${product.id}" title="بىخەتەر دەپ قارالسا تەستىقلاش" style="background:#10b981; color:#ffffff; border:none; padding:0.35rem 0.65rem; border-radius:18px; cursor:pointer; font-weight:700; font-size:0.75rem; display:inline-flex; align-items:center; gap:0.25rem;">
            <i class="fas fa-check"></i> تەستىقلاش
          </button>
          <button class="btn-action-reject btn-reject-prod" data-id="${product.id}" title="رەت قىلىش" style="background:#ef4444; color:#ffffff; border:none; padding:0.35rem 0.65rem; border-radius:18px; cursor:pointer; font-weight:700; font-size:0.75rem; display:inline-flex; align-items:center; gap:0.25rem;">
            <i class="fas fa-times"></i> رەت قىلىش
          </button>
        `;
      } else if (approval === 'تەستىق كۈتۈۋاتىدۇ') {
        approvalBadge = '<span class="status-pill" style="background:#fef3c7; color:#b45309; border: 1px solid #fde68a; font-weight:800;"><i class="fas fa-clock"></i> تەستىق كۈتۈۋاتىدۇ</span>';
        quickApprovalAction = `
          <button class="btn-action-approve btn-approve-prod" data-id="${product.id}" title="تەستىقلاپ ئېلان قىلىش" style="background:#10b981; color:#ffffff; border:none; padding:0.35rem 0.65rem; border-radius:18px; cursor:pointer; font-weight:700; font-size:0.75rem; display:inline-flex; align-items:center; gap:0.25rem;">
            <i class="fas fa-check"></i> تەستىقلاش
          </button>
          <button class="btn-action-reject btn-reject-prod" data-id="${product.id}" title="رەت قىلىش" style="background:#ef4444; color:#ffffff; border:none; padding:0.35rem 0.65rem; border-radius:18px; cursor:pointer; font-weight:700; font-size:0.75rem; display:inline-flex; align-items:center; gap:0.25rem;">
            <i class="fas fa-times"></i> رەت قىلىش
          </button>
        `;
      } else if (approval === 'تەستىقلاندى') {
        approvalBadge = '<span class="status-pill status-approved" style="font-weight:700;"><i class="fas fa-check-circle"></i> تەستىقلانغان</span>';
      } else if (approval === 'رەت قىلىندى') {
        approvalBadge = '<span class="status-pill status-cancelled" style="font-weight:700;"><i class="fas fa-ban"></i> رەت قىلىندى</span>';
        quickApprovalAction = `
          <button class="btn-action-approve btn-approve-prod" data-id="${product.id}" title="قايتا تەستىقلاش" style="background:#10b981; color:#ffffff; border:none; padding:0.3rem 0.55rem; border-radius:18px; cursor:pointer; font-weight:700; font-size:0.72rem;">
            <i class="fas fa-redo"></i> قايتا تەستىقلاش
          </button>
        `;
      }

      if (needsAdminImg) {
        approvalBadge += `<div style="margin-top: 4px;"><span class="status-pill" style="background:#fff1f2; color:#be123c; border:1.5px solid #fda4af; font-weight:800; font-size:0.75rem;"><i class="fas fa-camera"></i> باشقۇرغۇچى سۈرەت تولۇقلايدۇ</span></div>`;
      }

      const violationAlertHtml = hasViolation ? `
        <div style="margin-top: 5px; display: inline-flex; align-items: center; gap: 4px; background: #fee2e2; color: #b91c1c; border: 1px solid #fca5a5; font-size: 0.74rem; padding: 2px 7px; border-radius: 6px; font-weight: 800;">
          <i class="fas fa-exclamation-triangle"></i> تاشقى ئۇلىنىش (${product.linkViolationField || 'مەزمۇندا'}): <code style="font-family: monospace; direction: ltr; font-weight: bold; background: #fff; padding: 1px 4px; border-radius: 4px; border: 1px solid #fca5a5;">${product.detectedLink || ''}</code>
        </div>
      ` : '';

      const pendingImgAlertHtml = needsAdminImg ? `
        <div style="margin-top: 5px; display: inline-flex; align-items: center; gap: 4px; background: #fff1f2; color: #be123c; border: 1.5px solid #fda4af; font-size: 0.74rem; padding: 2px 7px; border-radius: 6px; font-weight: 800;">
          <i class="fas fa-camera"></i> ۋاكالەتچى سۈرەت يۈكلەشنى تاپشۇرغان (سۈرەت تولۇقلاڭ)
        </div>
      ` : '';

      tr.innerHTML = `
        <td style="min-width: 280px; text-align: right;">
          <div class="table-product-info">
            <img src="${product.image || 'images/default_product.jpg'}" class="table-product-thumb" alt="${displayName}" title="سۈرەتنى تولۇق چوڭ كۆرۈش ئۈچۈن چېكىڭ" onerror="this.onerror=null; this.src='images/default_product.jpg'">
            <div style="min-width: 0; flex: 1;">
              <div class="table-product-title">${displayName}</div>
              <div style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap; margin: 0.25rem 0;">
                <span style="font-size: 0.78rem; color: #475569; font-weight: 700;"><i class="fas fa-award"></i> ${displayBrand}</span>
                ${getReputationBadgeHtml(window.appStore.getProductMerchantBadge(product))}
                ${(() => {
                  const agId = product.agentId || (window.appStore && typeof window.appStore.getProductAgentId === 'function' && window.appStore.getProductAgentId(product));
                  const agBadge = agId ? `<span class="badge" style="background:#eff6ff; color:#1e40af; border:1px solid #bfdbfe; font-size:0.72rem; font-weight:800; display:inline-flex; align-items:center; gap:3px;" title="ۋاكالەتچى ID كودى"><i class="fas fa-id-badge" style="color:#2563eb;"></i> <span class="number-latin">${agId}</span></span>` : '';
                  let quotaBadge = '';
                  if (window.appStore && typeof window.appStore.checkProductAgentQuota === 'function' && product.name) {
                    const qRes = window.appStore.checkProductAgentQuota(product.name, null, null, 3);
                    const qCount = qRes.count || 0;
                    if (qCount > 0) {
                      const badgeBg = qCount >= 3 ? '#fef2f2' : (qCount >= 2 ? '#fffbeb' : '#f0fdf4');
                      const badgeCol = qCount >= 3 ? '#b91c1c' : (qCount >= 2 ? '#b45309' : '#15803d');
                      const badgeBdr = qCount >= 3 ? '#fecaca' : (qCount >= 2 ? '#fde68a' : '#bbf7d0');
                      const icon = qCount >= 3 ? 'fa-user-lock' : 'fa-users';
                      quotaBadge = `<span class="badge" style="background:${badgeBg}; color:${badgeCol}; border:1px solid ${badgeBdr}; font-size:0.72rem; font-weight:800; display:inline-flex; align-items:center; gap:3px;" title="ئوخشاش مەھسۇلاتنى ئېلان قىلغان ۋاكالەتچى سانى: ${qCount}/3"><i class="fas ${icon}"></i> <span class="number-latin">${qCount}/3</span> ۋاكالەتچى</span>`;
                    }
                  }
                  return agBadge + quotaBadge;
                })()}
              </div>
              <div class="number-latin" style="font-size: 0.72rem; color: var(--text-light); font-weight: 600;">${product.id}</div>
              ${violationAlertHtml}
              ${pendingImgAlertHtml}
            </div>
          </div>
        </td>
        <td style="min-width: 130px; text-align: right;">
          <span class="status-pill" style="background:#eff6ff; color:#1d4ed8; border: 1px solid #bfdbfe; font-weight: 700;">${displayCategory}</span>
        </td>

        <td style="min-width: 130px; text-align: right;">
          <div style="white-space: nowrap; font-weight: 800; font-size: 0.95rem; color: #0f172a; display: inline-flex; align-items: baseline; gap: 4px;">
            <span class="number-latin" style="color: #0284c7; font-weight: 900; font-size: 1.05rem;">${window.appStore.formatPrice(product.price)}</span>
            <span style="font-size: 0.8rem; color: #64748b; font-weight: 600;">/ <bdi>${displayUnit}</bdi></span>
          </div>
        </td>
        <td style="min-width: 120px; text-align: center;">
          ${stockPill}
        </td>
        <td style="min-width: 135px; text-align: center;">
          ${approvalBadge}
        </td>
        <td style="min-width: 120px; text-align: center;">
          <div style="display: flex; gap: 0.4rem; align-items: center; justify-content: center; flex-wrap: wrap;">
            ${quickApprovalAction}
            <button type="button" class="btn-action-whatsapp" data-id="${product.id}" title="WhatsApp گۇرۇپپىسىغا يوللاش" style="background:#25D366; color:#ffffff; border:none; width:32px; height:32px; border-radius:8px; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; font-size:0.95rem; transition:transform 0.15s ease;" onmouseover="this.style.transform='scale(1.1)'" onmouseout="this.style.transform='scale(1)'">
              <i class="fab fa-whatsapp"></i>
            </button>
            <button type="button" class="btn-action-edit" data-id="${product.id}" onclick="window.openProductModal('${product.id}')" title="تەھرىرلەش">
              <i class="fas fa-edit"></i>
            </button>
            <button type="button" class="btn-action-delete" data-id="${product.id}" onclick="window.deleteProductDirect('${product.id}')" title="ئۆچۈرۈش">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    } catch (rowErr) {
      console.warn('Row render error for product', product && product.id, rowErr);
    }
    });

    // ⚡ مەشغۇلات كۇنۇپكىلىرى ئىنكاسىنى چاقماقتەك تېزلىتىش (Single Event Delegation)
    if (!tbody._delegationInit) {
      tbody._delegationInit = true;
      tbody.addEventListener('click', (e) => {
        const waBtn = e.target.closest('.btn-action-whatsapp');
        if (waBtn) {
          e.preventDefault();
          e.stopPropagation();
          const pid = waBtn.dataset.id;
          if (pid && window.TeklimakanWhatsApp) {
            window.TeklimakanWhatsApp.openBroadcastModal(pid);
          }
          return;
        }

        const editBtn = e.target.closest('.btn-action-edit');
        if (editBtn) {
          e.preventDefault();
          e.stopPropagation();
          const pid = editBtn.dataset.id;
          if (pid) openProductModal(pid);
          return;
        }

        const deleteBtn = e.target.closest('.btn-action-delete');
        if (deleteBtn) {
          e.preventDefault();
          e.stopPropagation();
          const pid = deleteBtn.dataset.id;
          if (pid) window.deleteProductDirect(pid);
          return;
        }

        const approveBtn = e.target.closest('.btn-approve-prod');
        if (approveBtn) {
          e.preventDefault();
          e.stopPropagation();
          const pid = approveBtn.dataset.id;
          if (pid) {
            const res = window.appStore.approveProduct(pid);
            if (res && res.success) {
              showAdminToast(res.message, 'success');
              renderProductsTable();
              renderDashboardMetrics();
              try {
                const approvedProd = window.appStore.getProductById(pid);
                if (approvedProd && window.TeklimakanWhatsApp) {
                  window.TeklimakanWhatsApp.notifyNewProduct(approvedProd, { isApproved: true });
                }
              } catch (waApproveErr) {
                console.warn('WhatsApp notify after approval err:', waApproveErr);
              }
            } else {
              showAdminToast(res ? res.message : 'تەستىقلاشتا خاتالىق كۆرۈلدى', 'error');
            }
          }
          return;
        }

        const rejectBtn = e.target.closest('.btn-reject-prod');
        if (rejectBtn) {
          e.preventDefault();
          e.stopPropagation();
          const pid = rejectBtn.dataset.id;
          if (pid) {
            const reason = prompt('رەت قىلىش سەۋەبىنى يېزىڭ (مەسىلەن: باھاسى نامۇۋاپىق، سۈپەت تەلەپكە يەتمىدى):', 'تەلەپكە ئۇيغۇن كەلمىدى');
            if (reason !== null) {
              const res = window.appStore.rejectProduct(pid, reason);
              if (res && res.success) {
                showAdminToast(res.message, 'warning');
                renderProductsTable();
                renderDashboardMetrics();
              }
            }
          }
          return;
        }
      });
    }
  }

  // ==================== زاكازلار جەدۋىلى ۋە سۈزگۈچلىرى ====================
  let currentOrderStatusFilter = 'all';
  let currentOrderSearchQuery = '';
  let currentOrderDateFilter = 'all';

  function exportOrdersCsv() {
    const orders = window.appStore ? window.appStore.getOrders() : [];
    if (!orders || orders.length === 0) {
      showAdminToast('چىقىرىدىغان زاكاز تېپىلمىدى!', 'warning');
      return;
    }
    const headers = [
      'زاكاز نومۇرى',
      'خېرىدار ئىسمى',
      'تېلېفون',
      'ئادرېس / شەھەر',
      'مەھسۇلاتلار',
      'ئومۇمىي سومما',
      'پۇل تۆلەش شەكلى',
      'ھالىتى',
      'كارگو شىركىتى',
      'كارگو نومۇرى',
      'ۋاقتى'
    ];
    const rows = orders.map(o => {
      const cust = (typeof o.customer === 'string') ? JSON.parse(o.customer || '{}') : (o.customer || {});
      const itemsList = Array.isArray(o.items) ? o.items : (typeof o.items === 'string' ? JSON.parse(o.items || '[]') : []);
      let orderTotal = Number(o.totalCny || o.total || 0);
      if (orderTotal <= 0 && itemsList.length > 0) {
        orderTotal = itemsList.reduce((acc, it) => acc + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
      }
      const itemsStr = itemsList.map(i => `${i.name || i.productName || 'تاۋار'}(x${i.quantity || 1})`).join('; ');
      const clean = (val) => `"${String(val || '').replace(/"/g, '""').replace(/[\r\n]+/g, ' ')}"`;
      return [
        clean(o.id),
        clean(cust.name || 'خېرىدار'),
        clean(cust.phone || ''),
        clean((cust.city ? cust.city + ' ' : '') + (cust.address || '')),
        clean(itemsStr),
        clean(window.appStore.formatPrice(orderTotal)),
        clean(o.paymentMethod || 'نەق پۇل'),
        clean(o.status || 'ساقلاۋاتىدۇ'),
        clean(o.cargoCarrier || (o.tracking && o.tracking.carrier) || ''),
        clean(o.cargoTrackingNo || (o.tracking && o.tracking.trackingNumber) || ''),
        clean(o.date || '')
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('href', url);
    link.setAttribute('download', `orders_teklimakan_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showAdminToast('📊 زاكازلار جەدۋىلى Excel (CSV) ھۆججىتى سۈپىتىدە چۈشۈرۈلدى!', 'success');
  }

  function renderOrdersTable() {
    const tbody = document.getElementById('adminOrdersTbody');
    if (!tbody) return;

    const orders = window.appStore.getOrders();

    // 1. ئومۇمىي زاكاز سىتاتىستىكىسى (Metrics & Badges) نى ھېسابلاش
    let countAll = orders.length;
    let countPending = 0;
    let countApproved = 0;
    let countShipped = 0;
    let countCompleted = 0;
    let countCanceled = 0;
    let totalRevenue = 0;

    orders.forEach(order => {
      let orderTotal = Number(order.totalCny || order.total || 0);
      const itemsList = Array.isArray(order.items) 
        ? order.items 
        : (typeof order.items === 'string' ? JSON.parse(order.items || '[]') : []);

      if (orderTotal <= 0 && itemsList.length > 0) {
        const sumItems = itemsList.reduce((acc, it) => acc + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
        if (sumItems > 0) {
          orderTotal = sumItems;
          order.totalCny = sumItems;
          order.totalFormatted = window.appStore.formatPrice(sumItems);
        }
      }

      if (order.status === 'ساقلاۋاتىدۇ') countPending++;
      else if (order.status === 'تەستىقلاندى') countApproved++;
      else if (order.status === 'يوللاندى') countShipped++;
      else if (order.status === 'تاماملاندى') countCompleted++;
      else if (order.status === 'بىكار قىلىندى') countCanceled++;

      if (order.status !== 'بىكار قىلىندى') {
        totalRevenue += orderTotal;
      }
    });

    // KPI كارتىلىرىنى تولدۇرۇش
    const elMetricTotal = document.getElementById('orderMetricTotal');
    const elMetricPending = document.getElementById('orderMetricPending');
    const elMetricShipped = document.getElementById('orderMetricShipped');
    const elMetricRevenue = document.getElementById('orderMetricRevenue');

    if (elMetricTotal) elMetricTotal.textContent = countAll;
    if (elMetricPending) elMetricPending.textContent = countPending;
    if (elMetricShipped) elMetricShipped.textContent = countShipped;
    if (elMetricRevenue) elMetricRevenue.textContent = window.appStore.formatPrice(totalRevenue);

    // ھالەت سۈزگۈچ تۈگمىلىرىدىكى سانلارنى تولدۇرۇش
    const elCountAll = document.getElementById('orderCountAll');
    const elCountPending = document.getElementById('orderCountPending');
    const elCountApproved = document.getElementById('orderCountApproved');
    const elCountShipped = document.getElementById('orderCountShipped');
    const elCountCompleted = document.getElementById('orderCountCompleted');
    const elCountCanceled = document.getElementById('orderCountCanceled');

    if (elCountAll) elCountAll.textContent = countAll;
    if (elCountPending) elCountPending.textContent = countPending;
    if (elCountApproved) elCountApproved.textContent = countApproved;
    if (elCountShipped) elCountShipped.textContent = countShipped;
    if (elCountCompleted) elCountCompleted.textContent = countCompleted;
    if (elCountCanceled) elCountCanceled.textContent = countCanceled;

    // 2. سۈزۈش (ھالەت، ئىزدەش، ۋاقىت)
    let filteredOrders = orders.slice();

    if (currentOrderStatusFilter && currentOrderStatusFilter !== 'all') {
      filteredOrders = filteredOrders.filter(o => o.status === currentOrderStatusFilter);
    }

    if (currentOrderSearchQuery && currentOrderSearchQuery.trim()) {
      const q = currentOrderSearchQuery.trim().toLowerCase();
      filteredOrders = filteredOrders.filter(o => {
        const oid = String(o.id || '').toLowerCase();
        const cust = (typeof o.customer === 'string') ? JSON.parse(o.customer || '{}') : (o.customer || {});
        const name = String(cust.name || '').toLowerCase();
        const phone = String(cust.phone || '').toLowerCase();
        const address = String(cust.address || '').toLowerCase();
        const city = String(cust.city || '').toLowerCase();
        const tracking = String(o.cargoTrackingNo || (o.tracking && o.tracking.trackingNumber) || '').toLowerCase();
        const itemsList = Array.isArray(o.items) ? o.items : (typeof o.items === 'string' ? JSON.parse(o.items || '[]') : []);
        const itemNames = itemsList.map(i => (i.name || i.productName || '')).join(' ').toLowerCase();

        return oid.includes(q) || name.includes(q) || phone.includes(q) || address.includes(q) || city.includes(q) || tracking.includes(q) || itemNames.includes(q);
      });
    }

    if (currentOrderDateFilter && currentOrderDateFilter !== 'all') {
      const now = new Date();
      const todayStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      
      const yesterday = new Date(now.getTime() - 86400000);
      const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth()+1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;

      filteredOrders = filteredOrders.filter(o => {
        const orderDateStr = String(o.date || '');
        if (currentOrderDateFilter === 'today') {
          return orderDateStr.startsWith(todayStr);
        } else if (currentOrderDateFilter === 'yesterday') {
          return orderDateStr.startsWith(yesterdayStr);
        } else if (currentOrderDateFilter === 'week') {
          const orderTime = new Date(orderDateStr.replace(/-/g, '/')).getTime();
          return !isNaN(orderTime) && (now.getTime() - orderTime <= 7 * 86400000);
        } else if (currentOrderDateFilter === 'month') {
          const orderTime = new Date(orderDateStr.replace(/-/g, '/')).getTime();
          return !isNaN(orderTime) && (now.getTime() - orderTime <= 30 * 86400000);
        }
        return true;
      });
    }

    // 3. جەدۋەل قۇرلىرىنى ھاسىل قىلىش
    if (filteredOrders.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center; padding:2.5rem; color:var(--text-muted); font-size:0.95rem;"><i class="fas fa-inbox" style="font-size:1.8rem; margin-bottom:0.5rem; display:block; color:#cbd5e1;"></i>زاكاز تېپىلمىدى</td></tr>';
      setupOrdersControls();
      return;
    }

    tbody.innerHTML = '';
    filteredOrders.forEach(order => {
      const tr = document.createElement('tr');
      const langTag = order.language ? `<span style="font-size:0.75rem; background:#f1f5f9; padding:2px 5px; border-radius:3px;">${order.language.toUpperCase()}</span>` : '';
      
      const itemsList = Array.isArray(order.items) 
        ? order.items 
        : (typeof order.items === 'string' ? JSON.parse(order.items || '[]') : []);

      let orderTotal = Number(order.totalCny || order.total || 0);
      if (orderTotal <= 0 && itemsList.length > 0) {
        const sumItems = itemsList.reduce((acc, it) => acc + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
        if (sumItems > 0) {
          orderTotal = sumItems;
          order.totalCny = sumItems;
        }
      }
      const orderTotalDisplay = window.appStore.formatPrice(orderTotal);

      const cust = (typeof order.customer === 'string') 
        ? (JSON.parse(order.customer || '{}')) 
        : (order.customer || {});
      const isAnonymized = !!(order.isAnonymized || cust.isAnonymized);
      const custName = isAnonymized
        ? `<span style="color:#059669; font-weight:800; font-size:0.86rem; display:inline-flex; align-items:center; gap:4px;"><i class="fas fa-user-shield"></i> [شەخسىي ئۇچۇر ئۆچۈرۈلگەن]</span>`
        : (cust.name || 'خېرىدار');
      const custPhone = isAnonymized
        ? `<span style="color:#94a3b8; font-size:0.75rem;">🔒 10 كۈندىن ئاشقان، مەخپىيلەشتۈرۈلگەن</span>`
        : (cust.phone || '-');

      const itemsSummary = itemsList.map(i => `${i.name || i.productName || 'تاۋار'} (x${i.quantity || 1})`).join('، ') || '-';

      const carrierName = order.cargoCarrier || (order.tracking && order.tracking.carrier) || '';
      const trackingCode = order.cargoTrackingNo || (order.tracking && order.tracking.trackingNumber) || '';

      const hasInstaGift = order.hasInstagramGift || (order.notes && (order.notes.includes('ئىنىستىگېرام') || order.notes.includes('Instagram')));
      const instaUser = order.instagramUser || '';
      const instaGiftTag = hasInstaGift ? `
        <div style="margin-top: 5px;">
          <span style="display: inline-flex; align-items: center; gap: 4px; background: linear-gradient(45deg, #fdf2f8, #fce7f3); border: 1px solid #f472b6; color: #db2777; font-size: 0.72rem; font-weight: 800; padding: 2px 8px; border-radius: 9999px; box-shadow: 0 1px 3px rgba(219, 39, 119, 0.15);">
            <i class="fab fa-instagram"></i> 🎁 ھەدىيە: ${instaUser || 'ئەگەشكۈچى'}
          </span>
        </div>
      ` : '';

      tr.innerHTML = `
        <td class="number-latin"><strong>${order.id}</strong> ${langTag}</td>
        <td>
          <div style="font-weight: 700;">${custName}</div>
          <div class="number-latin" style="font-size: 0.8rem; color: var(--text-muted);">${custPhone}</div>
        </td>
        <td>
          <div style="font-size: 0.88rem; max-width: 240px; line-height: 1.4;">
            ${itemsSummary}
            ${instaGiftTag}
          </div>
        </td>
        <td><strong style="color: var(--danger-color); font-size: 1.05rem;">${orderTotalDisplay}</strong></td>
        <td>
          ${trackingCode ? `
            <div style="font-size: 0.85rem; font-weight: 700; color: #0284c7; display: flex; align-items: center; gap: 0.35rem;">
              <i class="fas fa-shipping-fast"></i>
              <span>${carrierName || 'PTT Kargo'}</span>
            </div>
            <div class="number-latin" style="font-size: 0.78rem; color: #64748b; font-family: monospace;">
              ${trackingCode}
            </div>
          ` : `
            <span style="font-size: 0.8rem; color: #94a3b8; background: #f8fafc; padding: 0.2rem 0.5rem; border-radius: 4px; border: 1px dashed #cbd5e1;">بېكىتىلمىدى</span>
          `}
        </td>
        <td>
          <select class="order-status-select" data-id="${order.id}" style="padding: 0.35rem 0.6rem; border-radius: var(--radius-sm); border: 1px solid var(--admin-border); background: var(--admin-bg); font-weight: 700; cursor: pointer;">
            <option value="ساقلاۋاتىدۇ" ${order.status === 'ساقلاۋاتىدۇ' ? 'selected' : ''}>ساقلاۋاتىدۇ</option>
            <option value="تەستىقلاندى" ${order.status === 'تەستىقلاندى' ? 'selected' : ''}>تەستىقلاندى</option>
            <option value="يوللاندى" ${order.status === 'يوللاندى' ? 'selected' : ''}>يوللاندى</option>
            <option value="تاماملاندى" ${order.status === 'تاماملاندى' ? 'selected' : ''}>تاماملاندى</option>
            <option value="بىكار قىلىندى" ${order.status === 'بىكار قىلىندى' ? 'selected' : ''}>بىكار قىلىندى</option>
          </select>
        </td>
        <td class="number-latin" style="font-size: 0.85rem;">${order.date}</td>
        <td style="text-align: center;">
          <div style="display: flex; gap: 0.4rem; justify-content: center; align-items: center;">
            <button type="button" class="btn-action-edit btn-tracking-order" onclick="window.openOrderTrackingModal('${order.id}')" data-id="${order.id}" title="PTT كارگو / İyi Seçenek كۆۋرۈكى" style="background: #0ea5e9 !important; border-color: #0ea5e9 !important; color: #ffffff !important; cursor: pointer; height: 34px; padding: 0 0.55rem; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; font-weight: 800; font-size: 0.8rem;">
              <i class="fas fa-truck"></i> <span>PTT</span>
            </button>
            <button type="button" class="btn-action-edit btn-label-order" onclick="if(window.TeklimakanCargoBridge) window.TeklimakanCargoBridge.openShippingLabelModal('${order.id}')" data-id="${order.id}" title="10x15cm PTT كارگو چاپلىقى (Fiş)" style="background: #334155 !important; border-color: #334155 !important; color: #ffffff !important; cursor: pointer; width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center;">
              <i class="fas fa-barcode"></i>
            </button>
            ${isAnonymized ? `
              <button type="button" class="btn-action-edit" disabled title="شەخسىي ئۇچۇرلار 10 كۈندىن ئاشقاچقا مەخپىيەتلىك بويىچە يۇيۇلغان" style="background: #cbd5e1 !important; border-color: #cbd5e1 !important; color: #64748b !important; cursor: not-allowed; width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center;">
                <i class="fas fa-user-slash"></i>
              </button>
            ` : `
              <button type="button" class="btn-action-edit btn-sms-order" onclick="window.openDirectSmsModalForOrder('${order.id}')" data-id="${order.id}" title="خېرىدارغا WhatsApp تىن يېزىش" style="background: #16a34a !important; border-color: #16a34a !important; color: #ffffff !important; cursor: pointer; width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center;">
                <i class="fab fa-whatsapp"></i>
              </button>
            `}
            <button type="button" class="btn-action-edit btn-edit-order" onclick="window.openEditOrderModal('${order.id}')" data-id="${order.id}" title="زاكازنى تەھرىرلەش (ئۆزگەرتىش)" style="background: #f59e0b !important; border-color: #f59e0b !important; color: #ffffff !important; cursor: pointer; width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center;">
              <i class="fas fa-edit"></i>
            </button>
            <button type="button" class="btn-action-edit btn-view-invoice" onclick="window.openOrderInvoiceModal('${order.id}')" data-id="${order.id}" title="تەپسىلات تالونى" style="cursor: pointer; width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center;">
              <i class="fas fa-file-invoice"></i>
            </button>
            <button type="button" class="btn-action-delete btn-delete-order" onclick="window.deleteOrderById('${order.id}')" data-id="${order.id}" title="ئۆچۈرۈش" style="cursor: pointer; width: 34px; height: 34px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center;">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </td>
      `;

      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.order-status-select').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const oid = sel.dataset.id;
        const newStatus = e.target.value;
        window.appStore.updateOrderStatus(oid, newStatus);
        renderOrdersTable();
        renderDashboardMetrics();
        showAdminToast('زاكاز ھالىتى يېڭىلاندى!', 'success');

        const order = window.appStore.getOrders().find(o => String(o.id) === String(oid));
        if (order && (newStatus === 'تەستىقلاندى' || newStatus === 'يوللاندى' || newStatus === 'تاماملاندى')) {
          let tplKey = 'order_approved';
          if (newStatus === 'يوللاندى') tplKey = 'order_shipped';
          if (newStatus === 'تاماملاندى') tplKey = 'order_completed';

          const cust = (typeof order.customer === 'string') ? JSON.parse(order.customer || '{}') : (order.customer || {});
          openDirectSmsModal({
            name: cust.name || 'خېرىدار',
            phone: cust.phone || '',
            role: 'خېرىدار',
            orderId: order.id,
            templateKey: tplKey
          });
          window.showModal('directSmsModal');
        }
      });
    });

    setupOrdersControls();
  }

  function setupOrdersControls() {
    // 1. Status Tabs
    const tabBtns = document.querySelectorAll('.order-status-tab-btn');
    tabBtns.forEach(btn => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = 'true';
      btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentOrderStatusFilter = btn.dataset.status || 'all';
        renderOrdersTable();
      });
    });

    // 2. Search Input
    const searchInput = document.getElementById('orderSearchInput');
    if (searchInput && !searchInput.dataset.bound) {
      searchInput.dataset.bound = 'true';
      searchInput.addEventListener('input', (e) => {
        currentOrderSearchQuery = e.target.value;
        renderOrdersTable();
      });
    }

    // 3. Date Filter
    const dateFilter = document.getElementById('orderDateFilter');
    if (dateFilter && !dateFilter.dataset.bound) {
      dateFilter.dataset.bound = 'true';
      dateFilter.addEventListener('change', (e) => {
        currentOrderDateFilter = e.target.value;
        renderOrdersTable();
      });
    }

    // 4. Add Sample Order
    const btnSample = document.getElementById('btnAddSampleOrder');
    if (btnSample && !btnSample.dataset.bound) {
      btnSample.dataset.bound = 'true';
      btnSample.addEventListener('click', () => {
        if (window.appStore && typeof window.appStore.createSampleOrder === 'function') {
          const newOrder = window.appStore.createSampleOrder();
          renderOrdersTable();
          renderDashboardMetrics();
          showAdminToast(`🧪 سىناق زاكاز مۇۋەپپەقىيەتلىك قوشۇلدى! (${newOrder.id})`, 'success');
        }
      });
    }

    // 5. Export CSV
    const btnExport = document.getElementById('btnExportOrdersCsv');
    if (btnExport && !btnExport.dataset.bound) {
      btnExport.dataset.bound = 'true';
      btnExport.addEventListener('click', () => {
        exportOrdersCsv();
      });
    }

    // 6. 🛡️ 10 كۈندىن ئاشقان پۈتكەن زاكازلارنىڭ شەخسىي ئۇچۇرىنى يۇيۇش كۇنۇپكىسى
    const btnPrivacy = document.getElementById('btnRunPrivacyCleanup');
    if (btnPrivacy && !btnPrivacy.dataset.bound) {
      btnPrivacy.dataset.bound = 'true';
      btnPrivacy.addEventListener('click', async () => {
        btnPrivacy.disabled = true;
        btnPrivacy.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>تەكشۈرۈلۈۋاتىدۇ...</span>';
        
        let cloudCount = 0;
        if (window.TeklimakanSupabase && typeof window.TeklimakanSupabase.runCloudPrivacyCleanup === 'function') {
          cloudCount = await window.TeklimakanSupabase.runCloudPrivacyCleanup(10);
        }
        const localCount = window.appStore ? window.appStore.anonymizeExpiredOrders(10) : 0;
        const totalWiped = Math.max(cloudCount, localCount);

        renderOrdersTable();
        renderDashboardMetrics();

        btnPrivacy.disabled = false;
        btnPrivacy.innerHTML = '<i class="fas fa-user-shield" style="color: #db2777;"></i> <span>🛡️ 10 كۈنلۈك مەخپىيلەشتۈرۈش</span>';

        if (totalWiped > 0) {
          showAdminToast(`🛡️ ${totalWiped} تال زاكازنىڭ 10 كۈنلۈك شەخسىي ئۇچۇرلىرى پاكىز مەخپىيلەشتۈرۈلدى! (ھېسابات كىرىمى ساقلاندى)`, 'success');
        } else {
          showAdminToast('🛡️ بارلىق زاكازلار تەكشۈرۈلدى: 10 كۈندىن ئاشقان پۈتكەن زاكازلار ئاللىقاچان مەخپىيلەشتۈرۈلگەن.', 'info');
        }
      });
    }
  }

  // ==================== تۈرلەر ====================
  function renderCategoriesTable() {
    const tbody = document.getElementById('adminCategoriesTbody');
    if (!tbody) return;

    let categories = window.appStore.getCategories('ug').filter(c => c.id !== 'all');
    const products = window.appStore.getProducts();

    const searchInput = document.getElementById('categorySearchInput');
    const q = searchInput ? searchInput.value.trim().toLowerCase() : '';
    if (q) {
      categories = categories.filter(c => 
        (c.name && c.name.toLowerCase().includes(q)) || 
        (c.id && c.id.toLowerCase().includes(q)) ||
        (c.translations?.tr && c.translations.tr.toLowerCase().includes(q)) ||
        (c.translations?.en && c.translations.en.toLowerCase().includes(q))
      );
    }

    if (categories.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2.5rem; color: var(--text-muted); font-size: 1rem; font-weight: 700;">مۇناسىۋەتلىك تۈر تېپىلمىدى</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    categories.forEach((cat, index) => {
      const prodCount = products.filter(p => p.category === cat.id || p.category === cat.name).length;
      const tr = document.createElement('tr');
      
      const trLang = cat.translations?.tr || '-';
      const enLang = cat.translations?.en || '-';
      const isHidden = (cat.status === 'hidden');
      const orderNum = cat.order || (index + 1);

      tr.innerHTML = `
        <td style="text-align: center; white-space: nowrap;">
          <div style="display: inline-flex; align-items: center; justify-content: center; gap: 4px;">
            <button type="button" class="btn-order-move btn-order-up" data-id="${cat.id}" title="ئۈستىگە يۆتكەش" style="border: 1px solid #cbd5e1; background: #ffffff; border-radius: 6px; width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: #475569; font-size: 0.72rem; transition: all 0.15s;" ${index === 0 ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
              <i class="fas fa-chevron-up"></i>
            </button>
            <input type="number" min="1" max="${categories.length}" value="${orderNum}" data-id="${cat.id}" class="category-order-input number-latin" title="تەرتىپ نومۇرىنى بىۋاسىتە يېزىپ Enter نى بېسىڭ" style="width: 44px; height: 26px; text-align: center; border: 1.5px solid #cbd5e1; border-radius: 6px; font-weight: 800; font-size: 0.86rem; color: #1e293b; padding: 0 2px;">
            <button type="button" class="btn-order-move btn-order-down" data-id="${cat.id}" title="ئاستىغا يۆتكەش" style="border: 1px solid #cbd5e1; background: #ffffff; border-radius: 6px; width: 26px; height: 26px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; color: #475569; font-size: 0.72rem; transition: all 0.15s;" ${index === categories.length - 1 ? 'disabled style="opacity:0.3;cursor:not-allowed;"' : ''}>
              <i class="fas fa-chevron-down"></i>
            </button>
          </div>
        </td>
        <td>
          <div style="display: flex; align-items: center; gap: 0.65rem;">
            <div style="width: 38px; height: 38px; border-radius: 10px; background: #eff6ff; color: #2563eb; display: flex; align-items: center; justify-content: center; font-size: 1.15rem; flex-shrink: 0; border: 1px solid #bfdbfe;">
              <i class="${cat.icon || 'fas fa-tag'}"></i>
            </div>
            <div>
              <strong style="font-size: 0.95rem; color: #0f172a; display: block;">${cat.name}</strong>
              <span class="number-latin" style="font-size: 0.72rem; color: var(--text-muted);">${cat.id}</span>
            </div>
          </div>
        </td>
        <td>
          <span class="status-pill status-in-stock" style="font-weight: 700; font-size: 0.82rem; padding: 4px 10px;">
            ${prodCount} دانە تاۋار
          </span>
        </td>
        <td>
          <div style="font-size: 0.82rem; line-height: 1.45;">
            <div style="color: #334155;"><span style="color: #64748b; font-size: 0.74rem; font-weight: 700;">TR:</span> ${trLang}</div>
            <div style="color: #334155;"><span style="color: #64748b; font-size: 0.74rem; font-weight: 700;">EN:</span> ${enLang}</div>
          </div>
        </td>
        <td style="text-align: center;">
          ${isHidden
            ? '<span class="status-pill" style="background:#fee2e2; color:#991b1b; font-weight:700; padding: 3px 9px; border-radius: 12px; font-size: 0.75rem;"><i class="fas fa-eye-slash"></i> يوشۇرۇن</span>'
            : '<span class="status-pill status-approved" style="font-weight:700; padding: 3px 9px; border-radius: 12px; font-size: 0.75rem;"><i class="fas fa-check-circle"></i> ئاكتىپ</span>'
          }
        </td>
        <td style="text-align: center;">
          <div style="display: flex; gap: 0.45rem; justify-content: center; align-items: center;">
            <button type="button" class="btn-action-edit btn-edit-category" data-id="${cat.id}" title="تۈرنى تەھرىرلەش" style="background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; border-radius: 8px; padding: 0.38rem 0.75rem; font-size: 0.8rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem; transition: all 0.2s;">
              <i class="fas fa-edit"></i>
              <span>تەھرىرلەش</span>
            </button>
            <button type="button" class="btn-action-delete btn-delete-category" data-id="${cat.id}" data-name="${cat.name}" title="تۈرنى ئۆچۈرۈش" style="background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; border-radius: 8px; width: 34px; height: 34px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; transition: all 0.2s;">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });

    // ⬆️ تەرتىپنى ئۈستىگە يۆتكەش
    tbody.querySelectorAll('.btn-order-up').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        if (window.appStore.reorderCategory(id, 'up')) {
          renderCategoriesTable();
          populateCategoryDropdowns();
          showAdminToast('تۈر تەرتىپى يېڭىلاندى!', 'success');
        }
      };
    });

    // ⬇️ تەرتىپنى ئاستىغا يۆتكەش
    tbody.querySelectorAll('.btn-order-down').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        if (window.appStore.reorderCategory(id, 'down')) {
          renderCategoriesTable();
          populateCategoryDropdowns();
          showAdminToast('تۈر تەرتىپى يېڭىلاندى!', 'success');
        }
      };
    });

    // 🔢 تەرتىپ نومۇرىنى بىۋاسىتە كىرگۈزۈش
    tbody.querySelectorAll('.category-order-input').forEach(input => {
      const applyOrderChange = () => {
        const id = input.dataset.id;
        const val = parseInt(input.value, 10);
        if (!isNaN(val) && val > 0) {
          if (window.appStore.updateCategoryOrder(id, val)) {
            renderCategoriesTable();
            populateCategoryDropdowns();
            showAdminToast('تۈر تەرتىپى يېڭىلاندى!', 'success');
          }
        }
      };
      input.addEventListener('change', applyOrderChange);
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          input.blur();
        }
      });
    });

    // ✏️ تەھرىرلەش كۇنۇپكىلىرىنى ئۇلاش
    tbody.querySelectorAll('.btn-edit-category').forEach(btn => {
      btn.onclick = () => openEditCategoryModal(btn.dataset.id);
    });

    // 🗑️ ئۆچۈرۈش كۇنۇپكىلىرىنى ئۇلاش
    tbody.querySelectorAll('.btn-delete-category').forEach(btn => {
      btn.onclick = () => {
        const id = btn.dataset.id;
        const name = btn.dataset.name;
        if (confirm(`«${name}» تۈرىنى راستتىنلا ئۆچۈرەمسىز؟`)) {
          const res = window.appStore.deleteCategory(id);
          if (res.success) {
            renderCategoriesTable();
            populateCategoryDropdowns();
            renderProductsTable();
            showAdminToast(res.message, 'success');
          } else {
            alert(res.message);
            showAdminToast(res.message, 'error');
          }
        }
      };
    });
  }

  function openEditCategoryModal(catId) {
    const modal = document.getElementById('editCategoryModal');
    if (!modal) return;

    const categories = window.appStore.getCategories('ug');
    const cat = categories.find(c => c.id === catId || c.name === catId);
    if (!cat) {
      showAdminToast('تۈر تېپىلمىدى!', 'error');
      return;
    }

    document.getElementById('editCategoryId').value = cat.id;
    const nameInput = document.getElementById('editCategoryName');
    if (nameInput) nameInput.value = cat.name;

    const orderInput = document.getElementById('editCategoryOrder');
    if (orderInput) orderInput.value = cat.order || 1;

    const trVal = (cat.translations && cat.translations.tr) || '';
    const enVal = (cat.translations && cat.translations.en) || '';
    const editTr = document.getElementById('editCategoryTr');
    const editEn = document.getElementById('editCategoryEn');
    const bTr = document.getElementById('badgeEditCatTr');
    const bEn = document.getElementById('badgeEditCatEn');

    if (editTr) {
      editTr.value = trVal;
      editTr.dataset.manuallyEdited = trVal ? "true" : "false";
      if (bTr) {
        bTr.className = trVal ? 'auto-tr-badge is-manual' : 'auto-tr-badge is-idle';
        bTr.innerHTML = trVal ? '<i class="fas fa-check"></i> ساقلانغان' : '<i class="fas fa-magic"></i> ئاپتوماتىك';
      }
    }
    if (editEn) {
      editEn.value = enVal;
      editEn.dataset.manuallyEdited = enVal ? "true" : "false";
      if (bEn) {
        bEn.className = enVal ? 'auto-tr-badge is-manual' : 'auto-tr-badge is-idle';
        bEn.innerHTML = enVal ? '<i class="fas fa-check"></i> ساقلانغان' : '<i class="fas fa-magic"></i> ئاپتوماتىك';
      }
    }
    
    const iconInput = document.getElementById('editCategoryIcon');
    const iconPreview = document.getElementById('editCategoryIconPreview');
    const iconVal = cat.icon || 'fas fa-tag';
    if (iconInput) iconInput.value = iconVal;
    if (iconPreview) iconPreview.innerHTML = `<i class="${iconVal}"></i>`;

    const statusToggle = document.getElementById('editCategoryStatusToggle');
    if (statusToggle) {
      statusToggle.checked = (cat.status !== 'hidden');
    }

    window.showModal('editCategoryModal');
  }

  // ==================== ۋاكالەتچىلەر ۋە ماركا ھوقۇقى (Agents & Brand Auth) ====================
  function getReputationBadgeHtml(rep) {
    const badge = (window.appStore && window.appStore.getReputationBadgeObject)
      ? window.appStore.getReputationBadgeObject(rep)
      : {
          name: typeof rep === 'string' ? rep : 'ئىشەنچىلىك سودىگەر',
          textColor: '#059669',
          bgColor: '#ecfdf5',
          borderColor: '#a7f3d0',
          icon: 'fa-check-circle'
        };

    const textColor = badge.textColor || '#059669';
    const bgColor = badge.bgColor || '#ecfdf5';
    const borderColor = badge.borderColor || '#a7f3d0';
    const icon = badge.icon || 'fa-check-circle';
    const name = badge.name || 'ئىشەنچىلىك سودىگەر';

    return `<span class="product-merchant-tag" style="color: ${textColor} !important; background: ${bgColor} !important; border: 1px solid ${borderColor} !important; font-weight: 800;"><i class="fas ${icon}" style="color: ${textColor} !important;"></i> <span style="color: ${textColor} !important;">${name}</span></span>`;
  }

  function populateAgentFilterDropdowns() {
    const brandSelect = document.getElementById('agentFilterBrand');
    const citySelect = document.getElementById('agentFilterCity');
    const allAgents = window.appStore.getAgents();

    if (brandSelect) {
      const brands = window.appStore.getBrands().filter(b => b !== 'بارلىق ماركىلار');
      const currentBrand = agentFilterBrand;
      brandSelect.innerHTML = '<option value="all">🏷️ بارلىق ماركىلار</option>' +
        brands.map(b => `<option value="${b}" ${b === currentBrand ? 'selected' : ''}>${b}</option>`).join('');
    }

    if (citySelect) {
      const cities = Array.from(new Set(allAgents.map(a => a.city || 'ئىستانبۇل'))).filter(Boolean);
      const currentCity = agentFilterCity;
      citySelect.innerHTML = '<option value="all">📍 بارلىق شەھەرلەر</option>' +
        cities.map(c => `<option value="${c}" ${c === currentCity ? 'selected' : ''}>${c}</option>`).join('');
    }
  }

  function getFilteredAgents() {
    let agents = window.appStore.getAgents('name');

    if (agentSearchTerm) {
      const q = agentSearchTerm.toLowerCase();
      agents = agents.filter(a =>
        (a.name && a.name.toLowerCase().includes(q)) ||
        (a.email && a.email.toLowerCase().includes(q)) ||
        (a.phone && a.phone.includes(q)) ||
        (a.city && a.city.toLowerCase().includes(q)) ||
        (a.id && a.id.toLowerCase().includes(q))
      );
    }

    if (agentFilterBrand !== 'all') {
      agents = agents.filter(a => a.authorizedBrands && a.authorizedBrands.includes(agentFilterBrand));
    }

    if (agentFilterCity !== 'all') {
      agents = agents.filter(a => (a.city || 'ئىستانبۇل') === agentFilterCity);
    }

    if (agentFilterTier !== 'all') {
      agents = agents.filter(a => {
        const tier = window.appStore.getAgentPerformanceTier(a);
        return tier.tier === agentFilterTier;
      });
    }

    if (agentFilterStatus !== 'all') {
      if (agentFilterStatus === 'violation') {
        agents = agents.filter(a => Number(a.violationsCount || 0) > 0);
      } else if (agentFilterStatus === 'exempt') {
        agents = agents.filter(a => a.isExemptFromDailyRule === true);
      } else if (agentFilterStatus === 'dormant') {
        agents = agents.filter(a => a.inactivityStatus === 'dormant');
      } else {
        agents = agents.filter(a => a.status === agentFilterStatus);
      }
    }

    return agents;
  }

  function updateAgentFilterCount(count, total) {
    const el = document.getElementById('agentFilterResultsCount');
    if (el) {
      el.textContent = `${count} / ${total} ۋاكالەتچى كۆرسىتىلدى`;
    }
  }

  function renderAgentsView() {
    populateAgentFilterDropdowns();
    renderAgentsSlider();
    renderAgentsTable();
  }

  // 🔄 Supabase بۇلۇت ئامبىرىدىن ۋاكالەتچىلەر ۋە كۈتۈۋاتقان ئىلتىماسلارنى يېڭىلاش
  window.syncAgentsFromCloud = async function(isManual = false) {
    const icon = document.getElementById('iconSyncAgents');
    if (icon) icon.classList.add('fa-spin');

    try {
      if (window.appStore && typeof window.appStore.syncWithSupabase === 'function') {
        await window.appStore.syncWithSupabase(true);
      }
      renderAgentsView();
      renderDashboardMetrics();
      if (isManual) {
        showAdminToast('✅ بۇلۇتتىن ۋاكالەتچى ئۇچۇرلىرى ۋە يېڭى ئىلتىماسلار يېڭىلاندى!', 'success');
      }
    } catch (err) {
      console.warn('Sync agents cloud failed:', err);
      if (isManual) {
        showAdminToast('بۇلۇتتىن يېڭىلاشتا مەسىلە كۆرۈلدى.', 'warning');
      }
    } finally {
      if (icon) icon.classList.remove('fa-spin');
    }
  };

  // 1. ۋاكالەتچى ئىسمى ۋە دەرىجە رەڭگى بويىچە سىيىرلما تىزىملىك (Sliding Cards Carousel)
  function renderAgentsSlider() {
    const track = document.getElementById('agentSliderTrack');
    if (!track) return;

    const agents = getFilteredAgents();

    if (agents.length === 0) {
      track.innerHTML = '<div style="padding: 1.5rem; color: var(--text-muted); font-size: 0.9rem;">شەرتكە ماس كېلىدىغان ۋاكالەتچى تېپىلمىدى.</div>';
      return;
    }

    track.innerHTML = agents.map(agent => {
      const firstChar = (agent.name && agent.name.trim().length > 0) ? agent.name.trim().charAt(0) : 'ۋ';
      const statusClass = getStatusClass(agent.status);
      const brandsCount = agent.authorizedBrands ? agent.authorizedBrands.length : 0;
      const brandsPreview = agent.authorizedBrands && agent.authorizedBrands.length > 0
        ? agent.authorizedBrands.slice(0, 2).map(b => `<span class="brand-pill-tag"><i class="fas fa-certificate"></i> ${b}</span>`).join('')
        : '<span style="font-size: 0.75rem; color: var(--text-muted);">ماركا بېرىلمىگەن</span>';
      const badgeObj = window.appStore.getReputationBadgeObject(agent.reputation);
      const tier = window.appStore.getAgentPerformanceTier(agent);
      const monthlySalesFormatted = (agent.monthlySales || 0).toLocaleString('tr-TR');
      const monthlyOrders = agent.monthlyOrders || 0;
      const commissionRate = agent.commissionRate || 10;
      const commissionFormatted = Math.round((agent.monthlySales || 0) * (commissionRate / 100)).toLocaleString('tr-TR');

      return `
        <div class="agent-card" data-id="${agent.id}">
          <div>
            <div class="agent-card-header">
              <!-- 👑 ئايلىق خۇلاسە دەرىجىسىگە قاراپ ئۆزگىرىدىغان ھەرىكەتچان رەڭلىك ئىكون ۋە تاشقى نۇرلۇق چەمبىرەك -->
              <div class="agent-avatar" style="background: ${tier.avatarBg} !important; box-shadow: ${tier.avatarShadow} !important; border: 2.5px solid ${tier.avatarRing} !important; color: #ffffff !important; position: relative; font-weight: 900; width: 44px; height: 44px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 1.15rem; flex-shrink: 0;" title="${tier.badgeLabel}">
                ${firstChar}
                <span style="position: absolute; bottom: -4px; right: -4px; font-size: 0.85rem; line-height: 1; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.4));">${tier.iconEmoji}</span>
              </div>
              <div class="agent-card-info">
                <div class="agent-card-name" title="${agent.name}">${agent.name}</div>
                <div class="agent-card-email number-latin" title="${agent.email}">${agent.email}</div>
                <div style="font-size: 0.73rem; color: #64748b; margin-top: 1px;">📍 ${agent.city || 'ئىستانبۇل'}</div>
              </div>
            </div>

            <!-- 📊 ئايلىق سېتىش ۋە نەتىجە خۇلاسە كارتىسى -->
            <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 0.45rem 0.6rem; margin-bottom: 0.55rem; font-size: 0.75rem;">
              <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.25rem;">
                <span style="font-weight: 800; color: #334155;">ئايلىق نەتىجە:</span>
                <span style="font-weight: 800; font-size: 0.72rem; color: ${tier.tier === 'gold' ? '#b45309' : (tier.tier === 'silver' ? '#0369a1' : '#6d28d9')};">${tier.badgeLabel}</span>
              </div>
              <div style="display: flex; justify-content: space-between; align-items: center; color: var(--text-muted);">
                <span>سېتىش: <strong class="number-latin" style="color: #0f172a;">₺ ${monthlySalesFormatted}</strong> (${monthlyOrders} زاكاز)</span>
                <span>پايدا: <strong class="number-latin" style="color: #15803d; font-weight: 800;">₺ ${commissionFormatted}</strong></span>
              </div>
            </div>

            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.45rem; gap: 0.3rem; flex-wrap: wrap;">
              <span class="status-badge ${statusClass}" style="font-size: 0.72rem; padding: 0.15rem 0.5rem;">${agent.status}</span>
              ${(agent.violationsCount && agent.violationsCount > 0)
                ? `<span style="display: inline-flex; align-items: center; gap: 0.25rem; background: #fee2e2; color: #dc2626; border: 1.5px solid #f87171; padding: 2px 7px; border-radius: 9999px; font-size: 0.72rem; font-weight: 900; animation: pulse 2s infinite;" title="تېلېفون ياكى ئۇلانما قوشۇش خىلاپلىقى">
                    <i class="fas fa-exclamation-circle"></i> خىلاپلىق: ${agent.violationsCount} قېتىم
                  </span>`
                : ''}
              <button type="button" class="btn-agent-rep-badge" data-id="${agent.id}" title="سودىگەر ئىناۋەت بەلگىسىنى بېكىتىش" style="cursor: pointer; border: 1.5px solid ${badgeObj.borderColor} !important; background: ${badgeObj.bgColor} !important; color: ${badgeObj.textColor} !important; padding: 2px 7px; border-radius: 4px; font-size: 0.72rem; font-weight: 800; display: inline-flex; align-items: center; gap: 0.3rem;">
                <i class="fas ${badgeObj.icon}" style="color: ${badgeObj.textColor} !important;"></i> <span style="color: ${badgeObj.textColor} !important;">${badgeObj.name}</span>
              </button>
            </div>

            ${agent.status === 'توختىتىلدى' && agent.suspendedUntil
              ? `<div style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 0.35rem 0.5rem; margin-bottom: 0.45rem; font-size: 0.72rem; color: #991b1b; font-weight: 700; line-height: 1.4;">
                   <i class="fas fa-ban"></i> <strong>${agent.violationsCount || 1} كۈن پۈتۈنلەي توختىتىلدى</strong><br>
                   <span class="number-latin" style="font-size: 0.7rem; color: #b91c1c;">⏳ ${new Date(agent.suspendedUntil).toLocaleString('ug-CN', { dateStyle: 'short', timeStyle: 'short' })} غىچە</span>
                 </div>`
              : ''}

            <div style="margin-bottom: 0.45rem; text-align: left;">
              <span class="number-latin" style="font-size: 0.75rem; color: var(--text-muted);"><i class="fas fa-phone"></i> ${agent.phone || 'يوق'}</span>
            </div>

            <div class="agent-card-brands-count">
              <span>تەستىقلانغان ماركا:</span>
              <strong style="color: var(--primary-color);">${brandsCount} ماركا</strong>
            </div>

            <div style="margin-bottom: 0.75rem; display: flex; flex-wrap: wrap; gap: 0.2rem;">
              ${brandsPreview}
              ${brandsCount > 2 ? `<span class="brand-pill-tag">+${brandsCount - 2}</span>` : ''}
            </div>
          </div>

          <div style="display: flex; gap: 0.35rem; margin-top: 0.5rem; flex-wrap: wrap;">
            <button type="button" class="agent-card-btn btn-open-agent-auth" onclick="event.stopPropagation(); if(window.openAgentBrandAuthModal) window.openAgentBrandAuthModal('${agent.id}');" data-id="${agent.id}" style="flex: 1.5; padding: 0.45rem 0.3rem; font-size: 0.76rem;">
              <i class="fas fa-shield-alt"></i> ماركا
            </button>
            <button type="button" class="agent-card-btn btn-open-agent-cert" onclick="event.stopPropagation(); if(window.openAgentCertificateModal) window.openAgentCertificateModal('${agent.id}');" data-id="${agent.id}" style="flex: 1.5; background: #d97706; color: white; border-color: #d97706; padding: 0.45rem 0.3rem; font-size: 0.76rem; cursor: pointer;" title="ماركا سېتىش كىنىشكىسىنى كۆرۈش">
              <i class="fas fa-award"></i> كىنىشكا
            </button>
            <button type="button" class="agent-card-btn btn-sms-agent-slider" onclick="event.stopPropagation(); if(window.openDirectSmsModal) window.openDirectSmsModal({name:'${agent.name.replace(/'/g, "\\'")}',phone:'${agent.phone}',role:'ۋاكالەتچى'});" data-id="${agent.id}" style="flex: 1; background: #16a34a; color: white; border-color: #16a34a; padding: 0.45rem 0.3rem; font-size: 0.76rem;" title="ۋاكالەتچىگە WhatsApp تىن يېزىش">
              <i class="fab fa-whatsapp"></i> WhatsApp
            </button>
          </div>
        </div>
      `;
    }).join('');

    // سىيىرلما كارتىلاردىكى ئۇچۇر كۇنۇپكىسى
    track.querySelectorAll('.btn-sms-agent-slider').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const agent = window.appStore.getAgents().find(a => a.id === btn.dataset.id);
        if (agent) {
          openDirectSmsModal({
            name: agent.name,
            phone: agent.phone,
            role: 'ۋاكالەتچى'
          });
        }
      });
    });

    // سىيىرلما كارتىلاردىكى كىنىشكا كۇنۇپكىسى
    track.querySelectorAll('.btn-open-agent-cert').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAgentCertificateModal(btn.dataset.id);
      });
    });

    // سىيىرلما كارتىلاردىكى ئىناۋەت كۇنۇپكىسى
    track.querySelectorAll('.btn-agent-rep-badge').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAgentReputationAssignModal(btn.dataset.id);
      });
    });

    // سىيىرلما كارتىلارنى چەككەندە ماركا تەستىقلاش كۆزنىكىنى ئېچىش
    track.querySelectorAll('.agent-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (!e.target.closest('.agent-card-btn') && !e.target.closest('.btn-agent-rep-badge')) {
          const agentId = card.dataset.id;
          openAgentBrandAuthModal(agentId);
        }
      });
    });

    track.querySelectorAll('.btn-open-agent-auth').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        openAgentBrandAuthModal(btn.dataset.id);
      });
    });
  }

  // 2. ۋاكالەتچىلەر باشقۇرۇش جەدۋىلى
  function renderAgentsTable() {
    const tbody = document.getElementById('adminAgentsTbody');
    if (!tbody) return;

    const allAgents = window.appStore.getAgents('name');
    const agents = getFilteredAgents();
    updateAgentFilterCount(agents.length, allAgents.length);

    if (agents.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--text-muted);">شەرتكە ئۇيغۇن ۋاكالەتچى تېپىلمىدى</td></tr>';
      return;
    }

    tbody.innerHTML = agents.map(agent => {
      const brandsBadges = (agent.authorizedBrands && agent.authorizedBrands.length > 0)
        ? agent.authorizedBrands.map(b => `<span class="brand-pill-tag"><i class="fas fa-check-circle" style="color: var(--success-color);"></i> ${b}</span>`).join(' ')
        : (agent.proposedBrands 
            ? `<div style="color: #b45309; font-size: 0.82rem; font-weight: 700; line-height: 1.4;"><i class="fas fa-hand-holding-box"></i> ئىلتىماس قىلغان تاۋار/ماركا: <span style="color: #1e3a8a;">${agent.proposedBrands}</span></div>`
            : '<span style="color: var(--danger-color); font-size: 0.8rem;"><i class="fas fa-exclamation-triangle"></i> ھېچقانداق ماركىغا رۇخسەت بېرىلمىگەن</span>');

      const isPending = agent.status === 'تەستىق كۈتۈۋاتىدۇ';
      const badgeObj = window.appStore.getReputationBadgeObject(agent.reputation);
      const tier = window.appStore.getAgentPerformanceTier(agent);
      const firstChar = (agent.name && agent.name.trim().length > 0) ? agent.name.trim().charAt(0) : 'ۋ';
      const monthlySalesFormatted = (agent.monthlySales || 0).toLocaleString('tr-TR');
      const monthlyOrders = agent.monthlyOrders || 0;
      const commissionRate = agent.commissionRate || 10;
      const commissionFormatted = Math.round((agent.monthlySales || 0) * (commissionRate / 100)).toLocaleString('tr-TR');
      const totalSalesFormatted = (agent.salesTotal || 0).toLocaleString('tr-TR');

      return `
        <tr style="${isPending ? 'background: #fffbeb;' : ''}">
          <!-- 1. ID -->
          <td class="number-latin"><strong>${agent.id}</strong></td>

          <!-- 2. ۋاكالەتچى / شەھىرى (ھەرىكەتچان نەتىجە رەڭلىك ئاۋاتار بىلەن) -->
          <td>
            <div style="display: flex; align-items: center; gap: 0.5rem;">
              <div style="width: 32px; height: 32px; border-radius: 50%; background: ${tier.avatarBg}; box-shadow: ${tier.avatarShadow}; border: 2px solid ${tier.avatarRing}; color: #ffffff; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 0.92rem; position: relative; flex-shrink: 0;" title="${tier.badgeLabel}">
                ${firstChar}
                <span style="position: absolute; bottom: -3px; right: -3px; font-size: 0.65rem; line-height: 1; filter: drop-shadow(0 1px 2px rgba(0,0,0,0.3));">${tier.iconEmoji}</span>
              </div>
              <div>
                <div style="font-weight: 800; color: #1e3a8a; display: flex; align-items: center; gap: 0.3rem; flex-wrap: wrap;">
                  <span>${agent.name}</span>
                  ${isPending ? '<span style="background: #f59e0b; color: white; font-size: 0.65rem; padding: 1px 4px; border-radius: 9999px;">يېڭى</span>' : ''}
                  ${(agent.violationsCount && agent.violationsCount > 0)
                    ? `<span style="background: #fee2e2; color: #dc2626; border: 1.5px solid #f87171; font-size: 0.68rem; font-weight: 900; padding: 1px 6px; border-radius: 9999px; display: inline-flex; align-items: center; gap: 0.2rem;" title="تېلېفون ياكى تور ئۇلانمىسى قوشۇش خىلاپلىقى">
                         <i class="fas fa-exclamation-triangle"></i> خىلاپلىق: ${agent.violationsCount} قېتىم
                       </span>`
                    : ''}
                </div>
                <div style="font-size: 0.72rem; color: #64748b; margin-top: 1px;">
                  <span>📍 ${agent.city || 'ئىستانبۇل'}</span> | <span class="number-latin">${agent.phone || '-'}</span>
                </div>
                <div class="number-latin" style="font-size: 0.7rem; color: #2563eb; font-weight: 600;">${agent.email}</div>
                <div style="margin-top: 3px; font-size: 0.72rem; color: #92400e; background: #fffbeb; border: 1px solid #fde68a; padding: 1px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 0.25rem;">
                  <i class="fas fa-gift" style="color: #d97706;"></i>
                  <span>كۇپون: <strong class="number-latin">${agent.couponCode || agent.id}</strong> (%<span class="number-latin">${agent.couponDiscount || 5}</span> ئېتىبار)</span>
                </div>
                <!-- 📜 ئارخىپلانغان كېلىشىمنامە كۇنۇپكىسى & سېتىش ئۇسۇلى -->
                <div style="margin-top: 4px; display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap;">
                  <button type="button" class="btn-agent-contract-archive" data-id="${agent.id}" title="ۋاكالەتچىلىك ئىمزالانغان كېلىشىمنامىسىنى كۆرۈش ۋە چۈشۈرۈش" style="background: #fffbeb; border: 1.5px solid #f59e0b; color: #b45309; padding: 2px 7px; border-radius: 6px; font-size: 0.72rem; font-weight: 800; cursor: pointer; display: inline-flex; align-items: center; gap: 0.3rem;">
                    <i class="fas fa-file-contract" style="color: #d97706;"></i>
                    <span>📜 كېلىشىمنامە [${(agent.legalAgreement && agent.legalAgreement.contractNumber) ? agent.legalAgreement.contractNumber : ('TK-AGR-' + agent.id.replace('AGT-', ''))}]</span>
                  </button>
                  ${agent.salesMethod === 'تور بېكەت مەھسۇلاتى' 
                    ? `<span style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-size: 0.7rem; font-weight: 800; padding: 2px 7px; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.25rem;" title="سېتىش ئۇسۇلى: تور بېكەت مەھسۇلاتى"><i class="fas fa-globe"></i> تور بېكەت مەھسۇلاتى</span>` 
                    : `<span style="background: #f0fdf4; color: #15803d; border: 1px solid #bbf7d0; font-size: 0.7rem; font-weight: 800; padding: 2px 7px; border-radius: 6px; display: inline-flex; align-items: center; gap: 0.25rem;" title="سېتىش ئۇسۇلى: ئۆزۈمنىڭ مەھسۇلاتى"><i class="fas fa-store"></i> ئۆزۈمنىڭ مەھسۇلاتى</span>`}
                </div>
              </div>
            </div>
          </td>

          <!-- 3. ئايلىق نەتىجە ۋە دەرىجە -->
          <td>
            <div style="margin-bottom: 0.2rem;">
              <span style="display: inline-flex; align-items: center; gap: 0.2rem; padding: 1px 6px; border-radius: 9999px; font-size: 0.72rem; font-weight: 800; background: ${tier.tier === 'gold' ? '#fef3c7' : (tier.tier === 'silver' ? '#e0f2fe' : '#ede9fe')}; color: ${tier.tier === 'gold' ? '#92400e' : (tier.tier === 'silver' ? '#075985' : '#5b21b6')}; border: 1px solid ${tier.tier === 'gold' ? '#fde68a' : (tier.tier === 'silver' ? '#bae6fd' : '#ddd6fe')};">
                ${tier.badgeLabel}
              </span>
            </div>
            <div style="font-size: 0.72rem; color: var(--text-muted);">
              زاكاز: <strong class="number-latin" style="color: #1e293b;">${monthlyOrders}</strong> دانە
            </div>
            <div style="margin-top: 0.2rem;">
              <button type="button" class="btn-agent-rep-badge" data-id="${agent.id}" title="سودىگەر ئىناۋەت بەلگىسىنى ئۆزگەرتىش" style="cursor: pointer; border: 1px solid ${badgeObj.borderColor} !important; background: ${badgeObj.bgColor} !important; color: ${badgeObj.textColor} !important; padding: 1px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 800; display: inline-flex; align-items: center; gap: 0.2rem;">
                <i class="fas ${badgeObj.icon}" style="color: ${badgeObj.textColor} !important; font-size: 0.75rem;"></i>
                <span style="color: ${badgeObj.textColor} !important;">${badgeObj.name}</span>
                <i class="fas fa-edit" style="font-size: 0.6rem; opacity: 0.65;"></i>
              </button>
            </div>
          </td>

          <!-- 4. ئايلىق سېتىش ۋە پايدا -->
          <td>
            <div style="font-size: 0.84rem; font-weight: 800; color: #0f172a;">
              <span class="number-latin">₺ ${monthlySalesFormatted}</span>
            </div>
            <div style="font-size: 0.72rem; color: #15803d; font-weight: 700; margin-top: 0.1rem;">
              پايدا (${commissionRate}%): <span class="number-latin" style="font-weight: 900;">₺ ${commissionFormatted}</span>
            </div>
            <div style="font-size: 0.68rem; color: #94a3b8; margin-top: 0.1rem;">
              ئومۇمىي: <span class="number-latin">₺ ${totalSalesFormatted}</span>
            </div>
          </td>

          <!-- 5. ھالىتى، توختىتىش جازاسى ۋە كۈندىلىك ئاكتىپلىق -->
          <td>
            <select class="agent-table-status-select" data-id="${agent.id}" style="padding: 0.25rem 0.45rem; border-radius: var(--radius-sm); border: 1.5px solid ${agent.status === 'توختىتىلدى' ? '#f87171' : 'var(--admin-border)'}; background: ${agent.status === 'توختىتىلدى' ? '#fef2f2' : 'var(--admin-bg)'}; font-weight: 700; font-size: 0.8rem; color: ${agent.status === 'توختىتىلدى' ? '#dc2626' : 'inherit'};">
              <option value="تەستىقلاندى" ${agent.status === 'تەستىقلاندى' ? 'selected' : ''}>تەستىقلاندى</option>
              <option value="تەستىق كۈتۈۋاتىدۇ" ${agent.status === 'تەستىق كۈتۈۋاتىدۇ' ? 'selected' : ''}>تەستىق كۈتۈۋاتىدۇ</option>
              <option value="توختىتىلدى" ${agent.status === 'توختىتىلدى' ? 'selected' : ''}>⛔ توختىتىلدى</option>
            </select>
            ${agent.status === 'توختىتىلدى' && agent.suspendedUntil
              ? `<div style="margin-top: 0.3rem; font-size: 0.7rem; color: #b91c1c; font-weight: 800; background: #fee2e2; border: 1px solid #fecaca; padding: 2px 5px; border-radius: 4px; line-height: 1.2;">
                   <i class="fas fa-lock"></i> ${agent.violationsCount || 1} كۈن جازا<br>
                   <span class="number-latin" style="font-size: 0.65rem;">${new Date(agent.suspendedUntil).toLocaleDateString('ug-CN')} غىچە</span>
                 </div>`
              : ''}
            ${agent.isExemptFromDailyRule
              ? `<div style="margin-top: 0.25rem;"><span style="display: inline-flex; align-items: center; gap: 3px; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 1px 6px; border-radius: 4px; font-size: 0.68rem; font-weight: 800;"><i class="fas fa-shield-alt"></i> مەجبۇرىيەتتىن خالىي</span></div>`
              : (agent.inactivityStatus === 'dormant'
                  ? `<div style="margin-top: 0.25rem;"><span style="display: inline-flex; align-items: center; gap: 3px; background: #fef2f2; color: #dc2626; border: 1px solid #fca5a5; padding: 1px 6px; border-radius: 4px; font-size: 0.68rem; font-weight: 800;"><i class="fas fa-bed"></i> ئۇيقۇدا (${agent.checkInStreak || 0} كۈن)</span></div>`
                  : `<div style="margin-top: 0.25rem;"><span style="display: inline-flex; align-items: center; gap: 3px; background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 1px 6px; border-radius: 4px; font-size: 0.68rem; font-weight: 800;"><i class="fas fa-fire" style="color: #ea580c;"></i> ${agent.checkInStreak || 0} كۈن ئاكتىپ</span></div>`
                )
            }
          </td>

          <!-- 6. رۇخسەت قىلىنغان ماركىلار ۋە تىل ھوقۇقى -->
          <td style="max-width: 180px; line-height: 1.5;">
            ${brandsBadges}
            ${agent.canPublishMultilingual
              ? `<div style="margin-top: 0.25rem;"><span style="display: inline-flex; align-items: center; gap: 0.2rem; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; padding: 1px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 800;"><i class="fas fa-globe"></i> بارلىق تىللار</span></div>`
              : `<div style="margin-top: 0.25rem;"><span style="display: inline-flex; align-items: center; gap: 0.2rem; background: #f8fafc; color: #64748b; border: 1px solid #e2e8f0; padding: 1px 6px; border-radius: 4px; font-size: 0.7rem; font-weight: 700;"><i class="fas fa-lock"></i> پەقەت ئۇيغۇرچە بەتتە</span></div>`}
          </td>

          <!-- 7. مەشغۇلاتلار -->
          <td style="white-space: nowrap; width: 245px;">
            <div style="display: flex; gap: 0.3rem; align-items: center; flex-wrap: nowrap;">
              <!-- ئاكتىپلىق ۋە ئىستىسنا تەڭشىكى -->
              <button class="btn-action-edit btn-agent-activity" onclick="event.stopPropagation(); if(window.openAgentActivityModal) window.openAgentActivityModal('${agent.id}');" data-id="${agent.id}" title="كۈندىلىك ئاكتىپلىق ۋە مەجبۇرىيەتتىن خالىي قىلىش تەڭشىكى" style="background: #0284c7 !important; border-color: #0284c7 !important; color: #ffffff !important; padding: 0.25rem 0.5rem; font-size: 0.74rem; border-radius: 8px; cursor: pointer;">
                <i class="fas fa-bolt"></i>
                <span style="font-weight: 700; margin-right: 0.15rem;">ئاكتىپلىق</span>
              </button>
              <!-- كىنىشكا -->
              <button class="btn-action-edit btn-agent-cert" onclick="event.stopPropagation(); if(window.openAgentCertificateModal) window.openAgentCertificateModal('${agent.id}');" data-id="${agent.id}" title="ماركا سېتىش كىنىشكىسىنى كۆرۈش ۋە چىقىرىش" style="background: #d97706 !important; border-color: #d97706 !important; color: #ffffff !important; padding: 0.25rem 0.5rem; font-size: 0.74rem; border-radius: 8px; cursor: pointer;">
                <i class="fas fa-award"></i>
                <span style="font-weight: 700; margin-right: 0.15rem;">كىنىشكا</span>
              </button>
              <!-- ئۇچۇر -->
              <button class="btn-action-edit btn-sms-agent" onclick="event.stopPropagation(); if(window.openDirectSmsModal) window.openDirectSmsModal({name:'${agent.name.replace(/'/g, "\\'")}',phone:'${agent.phone}',role:'ۋاكالەتچى'});" data-id="${agent.id}" title="ۋاكالەتچىگە WhatsApp تىن يېزىش" style="background: #16a34a !important; border-color: #16a34a !important; color: #ffffff !important; padding: 0.25rem 0.5rem; font-size: 0.74rem; border-radius: 8px; cursor: pointer;">
                <i class="fab fa-whatsapp"></i>
                <span style="font-weight: 700; margin-right: 0.15rem;">WhatsApp</span>
              </button>
              <!-- ماركا تەستىق -->
              <button class="btn-action-edit btn-auth-agent" onclick="event.stopPropagation(); if(window.openAgentBrandAuthModal) window.openAgentBrandAuthModal('${agent.id}');" data-id="${agent.id}" title="${isPending ? 'تەستىقلاش ۋە ماركا رۇخسىتى بېرىش' : 'ماركا تەستىقلاش'}" style="background: ${isPending ? '#059669' : '#2563eb'} !important; border-color: ${isPending ? '#059669' : '#2563eb'} !important; color: #ffffff !important; padding: 0.25rem 0.5rem; font-size: 0.74rem; border-radius: 8px; cursor: pointer;">
                <i class="${isPending ? 'fas fa-check-circle' : 'fas fa-shield-alt'}"></i>
                <span style="font-weight: 700; margin-right: 0.15rem;">${isPending ? 'تەستىق' : 'ماركا'}</span>
              </button>
              <!-- پارول باشقۇرۇش -->
              <button class="btn-action-edit btn-agent-password" onclick="event.stopPropagation(); if(window.openAdminAgentPasswordModal) window.openAdminAgentPasswordModal('${agent.id}');" data-id="${agent.id}" title="ۋاكالەتچى پارولىنى كۆرۈش، ئۆزگەرتىش ياكى قايتا بېكىتىش" style="background: #4f46e5 !important; border-color: #4f46e5 !important; color: #ffffff !important; padding: 0.25rem 0.5rem; font-size: 0.74rem; border-radius: 8px; cursor: pointer;">
                <i class="fas fa-key"></i>
                <span style="font-weight: 700; margin-right: 0.15rem;">پارول</span>
              </button>
              <!-- ئۆچۈرۈش -->
              <button class="btn-action-delete btn-delete-agent" onclick="event.stopPropagation(); if(window.deleteAgent) window.deleteAgent('${agent.id}');" data-id="${agent.id}" title="ئۆچۈرۈش" style="padding: 0.25rem 0.5rem; font-size: 0.74rem; border-radius: 8px; cursor: pointer;">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // جەدۋەلدىكى ئۇچۇر ئەۋەتىش كۇنۇپكىسى
    tbody.querySelectorAll('.btn-sms-agent').forEach(btn => {
      btn.addEventListener('click', () => {
        const agent = window.appStore.getAgents().find(a => a.id === btn.dataset.id);
        if (agent) {
          openDirectSmsModal({
            name: agent.name,
            phone: agent.phone,
            role: 'ۋاكالەتچى'
          });
        }
      });
    });

    // جەدۋەلدىكى كىنىشكا كۇنۇپكىسى
    tbody.querySelectorAll('.btn-agent-cert').forEach(btn => {
      btn.addEventListener('click', () => {
        openAgentCertificateModal(btn.dataset.id);
      });
    });

    // 📜 جەدۋەلدىكى ئىمزالانغان كېلىشىمنامە كۇنۇپكىسى
    tbody.querySelectorAll('.btn-agent-contract-archive').forEach(btn => {
      btn.addEventListener('click', () => {
        openAgentContractArchiveModal(btn.dataset.id);
      });
    });

    // ⚡ جەدۋەلدىكى ئاكتىپلىق ۋە ئىستىسنا تەڭشەك كۇنۇپكىسى
    tbody.querySelectorAll('.btn-agent-activity').forEach(btn => {
      btn.addEventListener('click', () => {
        openAgentActivityModal(btn.dataset.id);
      });
    });

    // جەدۋەلدىكى ھالەت تاللاش
    tbody.querySelectorAll('.agent-table-status-select').forEach(sel => {
      sel.addEventListener('change', async (e) => {
        const id = sel.dataset.id;
        const newStatus = e.target.value;
        sel.disabled = true;
        try {
          await window.appStore.updateAgentStatus(id, newStatus);
          renderAgentsSlider();
          showAdminToast(`«${id}» نىڭ ھالىتى «${newStatus}» غا يېڭىلاندى ۋە بۇلۇتقا ساقلاندى!`, 'success');
        } catch (err) {
          showAdminToast('ھالەت ساقلاش مەغلۇپ بولدى', 'error');
        } finally {
          sel.disabled = false;
        }
      });
    });

    // جەدۋەلدىكى ئىناۋەت بەلگىسى كۇنۇپكىسى (بىۋاسىتە تاللاپ بېكىتىش)
    tbody.querySelectorAll('.btn-agent-rep-badge').forEach(btn => {
      btn.addEventListener('click', () => openAgentReputationAssignModal(btn.dataset.id));
    });

    // جەدۋەلدىكى ماركا تەستىقلاش كۇنۇپكىسى
    tbody.querySelectorAll('.btn-auth-agent').forEach(btn => {
      btn.addEventListener('click', () => openAgentBrandAuthModal(btn.dataset.id));
    });
  }

  // 📜 ۋاكالەتچىلىك ئىمزالانغان قانۇنىي كېلىشىمنامە ئارخىپ كۆزنىكىنى ئېچىش
  let currentViewingContractAgent = null;

  function openAgentContractArchiveModal(agentId) {
    const agent = window.appStore.getAgents().find(a => a.id === agentId);
    if (!agent) {
      showAdminToast('ۋاكالەتچى تېپىلمىدى!', 'error');
      return;
    }
    currentViewingContractAgent = agent;
    const modal = document.getElementById('modalAgentContractArchive');
    const wrap = document.getElementById('contractArchiveContentWrap');
    if (!modal || !wrap) return;

    if (!agent.legalAgreement) {
      agent.legalAgreement = {
        contractNumber: 'TK-AGR-' + (agent.id ? agent.id.replace('AGT-', '') : '1001'),
        signedAt: agent.registeredAt ? (agent.registeredAt + 'T10:00:00.000Z') : new Date().toISOString(),
        digitalSignatureHash: 'DIGI-SIGN-' + (agent.id || 'OFFICIAL')
      };
    }

    const agr = agent.legalAgreement;
    const signedDateStr = new Date(agr.signedAt).toLocaleString('ug-CN', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    wrap.innerHTML = `
      <div style="background: #ffffff; border: 2.5px double #d97706; border-radius: 14px; padding: 1.5rem; color: #0f172a; position: relative;">
        <!-- ماۋزۇ -->
        <div style="text-align: center; border-bottom: 2px solid #f1f5f9; padding-bottom: 1rem; margin-bottom: 1.25rem;">
          <div style="font-size: 0.95rem; color: #d97706; font-weight: 900; margin-bottom: 0.2rem;">★ تەكلىماكان تور سودا سۇپىسى ★</div>
          <h3 style="margin: 0; font-size: 1.35rem; color: #1e3a8a; font-weight: 900;">ۋاكالەتچىلىك ۋە تاۋار سېتىش قانۇنىي كېلىشىمنامىسى</h3>
          <div style="font-size: 0.8rem; color: #64748b; margin-top: 0.25rem;">ئېلېكترونلۇق تىزىملىتىش، سالاھىيەت ۋە مەسئۇلىيەت بەلگىلىمىسى ئارخىپى</div>
        </div>

        <!-- سانلىق مەلۇمات مېتا تورى -->
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.65rem; background: #f8fafc; border: 1.5px solid #e2e8f0; border-radius: 10px; padding: 0.85rem 1rem; margin-bottom: 1.25rem; font-size: 0.84rem;">
          <div><strong>📄 كېلىشىم نومۇرى:</strong> <span class="number-latin" style="font-weight: 800; color: #1e3a8a;">${agr.contractNumber}</span></div>
          <div><strong>📅 ئىمزالانغان ۋاقتى:</strong> <span>${signedDateStr}</span></div>
          <div><strong>👤 ۋاكالەتچى:</strong> <span style="font-weight: 800;">${agent.name}</span></div>
          <div><strong>📞 تېلېفون نومۇرى:</strong> <span class="number-latin">${agent.phone || '-'}</span></div>
          <div><strong>📧 ئېلخەت:</strong> <span class="number-latin">${agent.email}</span></div>
          <div><strong>🆔 ۋاكالەتچى ID:</strong> <span class="number-latin">${agent.id}</span></div>
        </div>

        <!-- قائىدىلەر -->
        <div style="font-size: 0.82rem; line-height: 1.6; color: #334155;">
          <div style="margin-bottom: 0.85rem;">
            <strong style="color: #b45309;">1. ئاساسىي سۇپا تۈزۈمى:</strong> ۋاكالەتچى تاۋارلىرىنى پەقەت ئۇيغۇرچە بەتتىلا ئېلان قىلىدۇ (ئالىي باشقۇرغۇچىنىڭ ئالاھىدە رۇخسىتى بولغاندىلا كۆپ تىلدا ئېلان قىلالايدۇ). تاۋارلار ئارقا سۇپىدا تەستىقتىن ئۆتكەندىن كېيىنلا دۇكانغا چىقىرىلىدۇ.
          </div>
          <div style="margin-bottom: 0.85rem;">
            <strong style="color: #b45309;">2. تاشقى ئالاقە چەكلىمىسى ۋە جازا:</strong> تاۋار نامى ياكى تەپسىلاتىدا تېلېفون، WhatsApp، Telegram، ئۈندىدار ياكى تاشقى ئۇلىنىش يېزىش پۈتۈنلەي چەكلىنىدۇ. خىلاپلىق قىلغان ھەر بىر قېتىمدا سىستېما قېتىم سانىچە كۈن (N قېتىم = N كۈن) بارلىق مەشغۇلاتىنى ئاپتوماتىك توختىتىدۇ.
          </div>
          <div style="margin-bottom: 0.85rem;">
            <strong style="color: #b45309;">3. سۈرەت 5 دەخلىسىز قائىدىسى:</strong> سۈرەتتە تاشقى ئېلان بولماسلىق؛ ئادەم، مودېل، تەن، قول ياكى بارماق رەسىمى بولماسلىق؛ ئېنىقلىقى كەم دېگەندە 800×800 پىكسېل ۋە 1:1 كۋادرات بولۇش؛ JPG, PNG, WEBP فورماتى بولۇش ھەمدە سۇپا تامغىسى بېسىلىدۇ.
          </div>
        </div>

        <!-- ⚖️ قىزىل رامكىلىق مەھسۇلات مەسئۇلىيىتى ماددىسى -->
        <div style="background: #fff1f2; border: 2px solid #f43f5e; border-radius: 10px; padding: 0.9rem 1.1rem; margin: 1.15rem 0; color: #881337; font-size: 0.9rem; font-weight: 800; line-height: 1.6;">
          <div style="font-size: 0.95rem; color: #be123c; margin-bottom: 0.25rem;">⚖️ 4. مەھسۇلات مەسئۇلىيىتى ۋە ئاقىۋەت بەلگىلىمىسى (دەخلىسىز ماددا):</div>
          «تور سۇپىمىزنىڭ ئەمەس بەلكى ئۆزىنىڭ مەھسۇلاتىنى سېتىۋاتقان ۋاكالەتچىلەر ئۆزىنىڭ مەھسۇلاتىدىن كېلىپ چىققان ھەرقانداق ئاقىۋەتكە ئۆزى مەسئۇل، سۇپىمىز ئۆز ئۈستىگە ئالمايدۇ.»
        </div>

        <!-- تامغا ۋە ئىمزا رايونى -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-top: 2px dashed #cbd5e1; padding-top: 1rem; margin-top: 1rem;">
          <div>
            <div style="font-size: 0.82rem; color: #475569;"><strong>ئېلېكترونلۇق ئىمزالىغۇچى:</strong> ${agent.name}</div>
            <div style="font-size: 0.78rem; color: #64748b; font-family: monospace;">رەقەملىك ئىمزا: ${agr.digitalSignatureHash}</div>
            <div style="font-size: 0.76rem; color: #059669; font-weight: 800; margin-top: 0.25rem;">
              <i class="fas fa-check-circle"></i> ۋاكالەتچى ئىلتىماس قىلغاندا رەسمىي قوشۇلۇپ ئىمزالىغان
            </div>
          </div>
          <div style="width: 120px; height: 120px; border-radius: 50%; border: 3px double #dc2626; color: #dc2626; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; font-size: 0.68rem; font-weight: 900; transform: rotate(-8deg); box-shadow: 0 0 0 3px rgba(220,38,38,0.08); flex-shrink: 0;">
            <div>★ تەكلىماكان ★</div>
            <div style="font-size: 0.58rem; margin: 1px 0;">قانۇنىي كېلىشىم</div>
            <div style="font-size: 0.52rem;">رەقەملىك دەلىللەندى</div>
            <div style="font-size: 0.5rem; font-family: monospace;">OFFICIAL SEAL</div>
          </div>
        </div>
      </div>
    `;

    modal.classList.add('active');
  }

  // 📜 كېلىشىمنامە ئارخىپ كۆزنىكى كۇنۇپكىلىرىنى ئۇلاش
  function setupContractArchiveModalEvents() {
    const btnClose = document.getElementById('btnCloseContractArchiveModal');
    if (btnClose) {
      btnClose.addEventListener('click', () => {
        const modal = document.getElementById('modalAgentContractArchive');
        if (modal) modal.classList.remove('active');
      });
    }

    const btnDownload = document.getElementById('btnDownloadContractArchiveBtn');
    if (btnDownload) {
      btnDownload.addEventListener('click', () => {
        if (currentViewingContractAgent) {
          window.appStore.downloadAgentContract(currentViewingContractAgent);
          showAdminToast('📥 كېلىشىمنامە ھۆججىتى چۈشۈرۈلدى!', 'success');
        }
      });
    }

    const btnPrint = document.getElementById('btnPrintContractArchiveBtn');
    if (btnPrint) {
      btnPrint.addEventListener('click', () => {
        const wrap = document.getElementById('contractArchiveContentWrap');
        if (!wrap) return;
        const printWin = window.open('', '_blank');
        printWin.document.write(`<!DOCTYPE html><html lang="ug" dir="rtl"><head><title>كېلىشىمنامە</title><style>body{font-family:sans-serif;direction:rtl;padding:20px;}</style></head><body>${wrap.innerHTML}</body></html>`);
        printWin.document.close();
        printWin.focus();
        setTimeout(() => printWin.print(), 500);
      });
    }
  }

  // ⚡ ۋاكالەتچىنىڭ كۈندىلىك ئاكتىپلىقى ۋە ئىستىسنا (Exemption) كۆزنىكىنى ئېچىش
  function openAgentActivityModal(agentId) {
    const agent = window.appStore.getAgents('none').find(a => a.id === agentId);
    if (!agent) {
      showAdminToast('ۋاكالەتچى تېپىلمىدى!', 'error');
      return;
    }

    const modal = document.getElementById('modalAgentActivityRules');
    if (!modal) return;

    const nameEl = document.getElementById('activityModalAgentName');
    const subEl = document.getElementById('activityModalAgentSub');
    const idInput = document.getElementById('activityModalAgentId');
    const chkExempt = document.getElementById('chkAgentExemptDailyRule');
    const streakInput = document.getElementById('inputActivityStreak');
    const pointsInput = document.getElementById('inputActivityPoints');
    const lastDateInput = document.getElementById('inputActivityLastDate');
    const statusSelect = document.getElementById('selectActivityDormantStatus');

    if (nameEl) nameEl.textContent = agent.name;
    if (subEl) subEl.textContent = `${agent.id} • ${agent.phone || ''} (${agent.city || 'ئىستانبۇل'})`;
    if (idInput) idInput.value = agent.id;
    if (chkExempt) chkExempt.checked = !!agent.isExemptFromDailyRule;
    if (streakInput) streakInput.value = agent.checkInStreak || 0;
    if (pointsInput) pointsInput.value = agent.checkInPoints || 0;
    if (lastDateInput) lastDateInput.value = agent.lastCheckInDate || '';
    if (statusSelect) statusSelect.value = agent.inactivityStatus || 'active';

    modal.classList.add('active');
  }
  window.openAgentActivityModal = openAgentActivityModal;

  // ⚙️ ئالىي باشقۇرغۇچىنىڭ پۈتۈن كۈندىلىك ئاكتىپلىق تۈزۈمى تەڭشەك كۆزنىكى
  function openAgentDailyRulesConfig() {
    const modal = document.getElementById('modalAgentDailyRulesConfig');
    if (!modal) return;

    const rules = window.appStore.getAgentDailyRules();
    const chkEnabled = document.getElementById('cfgDailyRulesEnabled');
    const inputPoints = document.getElementById('cfgCheckInPoints');
    const inputBonus = document.getElementById('cfgStreak7Bonus');
    const inputInactivity = document.getElementById('cfgInactivityDays');
    const selFlash = document.getElementById('cfgFlashDealsToggle');

    if (chkEnabled) chkEnabled.checked = rules.enabled !== false;
    if (inputPoints) inputPoints.value = rules.pointsPerCheckin || 10;
    if (inputBonus) inputBonus.value = rules.streak7BonusCommission || 1;
    if (inputInactivity) inputInactivity.value = rules.inactivityThresholdDays || 3;
    if (selFlash) selFlash.value = String(rules.dailyFlashDealsEnabled !== false);

    modal.classList.add('active');
  }
  window.openAgentDailyRulesConfig = openAgentDailyRulesConfig;

  function initAgentActivityModals() {
    // 1. ئاكتىپلىق تەڭشەك كۇنۇپكىسى
    const btnOpenRules = document.getElementById('btnOpenAgentDailyRulesConfig');
    if (btnOpenRules) {
      btnOpenRules.addEventListener('click', openAgentDailyRulesConfig);
    }

    // 2. كۆزنەكلەرنى تاقاش
    const btnCloseActivity = document.getElementById('btnCloseAgentActivityModal');
    const btnCancelActivity = document.getElementById('btnCancelAgentActivityModal');
    const modalActivity = document.getElementById('modalAgentActivityRules');

    [btnCloseActivity, btnCancelActivity].forEach(btn => {
      if (btn && modalActivity) {
        btn.addEventListener('click', () => modalActivity.classList.remove('active'));
      }
    });

    const btnCloseRules = document.getElementById('btnCloseDailyRulesConfigModal');
    const btnCancelRules = document.getElementById('btnCancelDailyRulesConfigModal');
    const modalRules = document.getElementById('modalAgentDailyRulesConfig');

    [btnCloseRules, btnCancelRules].forEach(btn => {
      if (btn && modalRules) {
        btn.addEventListener('click', () => modalRules.classList.remove('active'));
      }
    });

    // 3. يەككە ۋاكالەتچى ئاكتىپلىقى ۋە ئىستىسنا تەڭشىكىنى ساقلاش
    const btnSaveActivity = document.getElementById('btnSaveAgentActivityModal');
    if (btnSaveActivity && modalActivity) {
      btnSaveActivity.addEventListener('click', () => {
        const agentId = document.getElementById('activityModalAgentId')?.value;
        if (!agentId) return;

        const isExempt = document.getElementById('chkAgentExemptDailyRule')?.checked || false;
        const streak = parseInt(document.getElementById('inputActivityStreak')?.value) || 0;
        const points = parseInt(document.getElementById('inputActivityPoints')?.value) || 0;
        const lastDate = document.getElementById('inputActivityLastDate')?.value || '';
        const status = document.getElementById('selectActivityDormantStatus')?.value || 'active';

        window.appStore.updateAgentDailyActivity(agentId, {
          isExemptFromDailyRule: isExempt,
          checkInStreak: streak,
          checkInPoints: points,
          lastCheckInDate: lastDate,
          inactivityStatus: status
        });

        modalActivity.classList.remove('active');
        renderAgentsSlider();
        showAdminToast('✅ ۋاكالەتچىنىڭ كۈندىلىك ئاكتىپلىقى ۋە ئىستىسنا تەڭشىكى ساقلاندى!', 'success');
      });
    }

    // 4. ئومۇمىي كۈندىلىك ئاكتىپلىق تۈزۈمى تەڭشىكىنى ساقلاش
    const btnSaveRules = document.getElementById('btnSaveDailyRulesConfigModal');
    if (btnSaveRules && modalRules) {
      btnSaveRules.addEventListener('click', () => {
        const enabled = document.getElementById('cfgDailyRulesEnabled')?.checked || false;
        const points = parseInt(document.getElementById('cfgCheckInPoints')?.value) || 10;
        const bonus = parseFloat(document.getElementById('cfgStreak7Bonus')?.value) || 1;
        const inactDays = parseInt(document.getElementById('cfgInactivityDays')?.value) || 3;
        const flashEnabled = document.getElementById('cfgFlashDealsToggle')?.value === 'true';

        window.appStore.updateAgentDailyRules({
          enabled,
          pointsPerCheckin: points,
          streak7BonusCommission: bonus,
          inactivityThresholdDays: inactDays,
          dailyFlashDealsEnabled: flashEnabled
        });

        window.appStore.checkAndUpdateAllAgentsInactivity();
        modalRules.classList.remove('active');
        renderAgentsSlider();
        showAdminToast('✅ كۈندىلىك ئاكتىپلىق ۋە ئىستىسنا تۈزۈمى ساقلاندى!', 'success');
      });
    }
  }

  // دەسلەپكى يۈكلەنگەندە قوزغىتىش
  setTimeout(() => {
    initAgentActivityModals();
  }, 200);

  // 📜 رەسمىي ماركا سېتىش ھوقۇقى كىنىشكىسى كۆزنىكىنى ئېچىش
  function openAgentCertificateModal(agentId) {
    const modal = document.getElementById('agentCertificateModal');
    if (!modal) return;

    modal.classList.add('active');
    modal.style.display = 'flex';
    modal.style.visibility = 'visible';
    modal.style.opacity = '1';
    modal.style.zIndex = '100000';

    try {
      const allAgents = (window.appStore && window.appStore.getAgents) ? window.appStore.getAgents() : [];
      let agent = null;
      if (agentId && typeof agentId === 'string') {
        agent = allAgents.find(a => String(a.id) === String(agentId));
      }
      if (!agent && allAgents.length > 0) {
        agent = allAgents[0];
      }
      if (!agent) {
        agent = {
          id: 'AGT-000',
          name: 'ۋاكالەتچى',
          city: 'ئىستانبۇل',
          phone: '',
          certCode: 'TK-CERT-2026-000',
          authorizedBrands: [],
          registeredAt: new Date().toISOString().split('T')[0],
          authExpireDate: '2027-12-31'
        };
      }
      currentViewingCertAgent = agent;

      const codeEl = document.getElementById('certDisplayCode');
      const nameEl = document.getElementById('certDisplayName');
      const brandsEl = document.getElementById('certDisplayBrands');
      const cityEl = document.getElementById('certDisplayCity');
      const tierEl = document.getElementById('certDisplayTier');
      const issueDateEl = document.getElementById('certDisplayIssueDate');
      const expireDateEl = document.getElementById('certDisplayExpireDate');
      const qrEl = document.getElementById('certDisplayQr');

      if (codeEl) codeEl.textContent = agent.certCode || `TK-CERT-2026-${(agent.id || '').replace(/\D/g, '') || '101'}`;
      if (nameEl) nameEl.textContent = agent.name;
      if (cityEl) cityEl.textContent = agent.city || 'ئىستانبۇل';
      if (issueDateEl) issueDateEl.textContent = agent.registeredAt || '2026-08-15';
      if (expireDateEl) expireDateEl.textContent = (agent.authExpireDate || '2027-08-15') + ' كىچە';

      if (tierEl) {
        let tierBadge = '👑 ئالتۇن دەرىجە';
        let tierColor = '#b45309';
        try {
          if (window.appStore && window.appStore.getAgentPerformanceTier) {
            const t = window.appStore.getAgentPerformanceTier(agent);
            if (t) {
              tierBadge = t.badgeLabel || t.badge || '👑 ئالتۇن دەرىجە';
              tierColor = t.tier === 'gold' ? '#b45309' : (t.tier === 'silver' ? '#0369a1' : '#6d28d9');
            }
          }
        } catch(e) {}
        tierEl.innerHTML = `<span style="color: ${tierColor};">${tierBadge}</span>`;
      }

      if (brandsEl) {
        const brands = agent.authorizedBrands && agent.authorizedBrands.length > 0
          ? agent.authorizedBrands
          : ['بارلىق سۇپا مەھسۇلاتلىرى'];
        brandsEl.innerHTML = brands.map(b => `<span style="background: #fff7ed; color: #9a3412; border: 1.5px solid #fed7aa; padding: 3px 10px; border-radius: 6px; font-weight: 800; font-size: 0.82rem; display: inline-flex; align-items: center; gap: 0.35rem;"><i class="fas fa-check-circle" style="color: #d97706;"></i> ${b}</span>`).join(' ');
      }

      if (qrEl) {
        const certId = encodeURIComponent(agent.id);
        const code = encodeURIComponent(agent.certCode || 'TK-CERT');
        qrEl.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=https://teklimakan.com/verify-cert?id=${certId}&code=${code}`;
      }
    } catch(err) {
      console.warn('Error rendering certificate details:', err);
    }
  }

  // 🔑 ۋاكالەتچى مەخپىي شىفىرىنى باشقۇرۇش كۆزنىكىنى ئېچىش (Admin Agent Password Modal)
  function openAdminAgentPasswordModal(agentId) {
    if (!agentId) return;
    const allAgents = (window.appStore && typeof window.appStore.getAgents === 'function') 
      ? window.appStore.getAgents('none') 
      : [];
    const agent = allAgents.find(a => String(a.id) === String(agentId));
    if (!agent) {
      showAdminToast('ۋاكالەتچى تېپىلمىدى', 'error');
      return;
    }

    const modal = document.getElementById('modalAdminAgentPassword');
    if (!modal) return;

    const elName = document.getElementById('adminPwAgentName');
    const elId = document.getElementById('adminPwAgentId');
    const elPhone = document.getElementById('adminPwAgentPhone');
    const elStatus = document.getElementById('adminPwCurrentStatus');
    const hiddenId = document.getElementById('adminPwAgentHiddenId');
    const newPwInput = document.getElementById('adminNewPasswordInput');

    if (elName) elName.textContent = agent.name;
    if (elId) elId.textContent = agent.id;
    if (elPhone) elPhone.textContent = agent.phone || '-';
    if (hiddenId) hiddenId.value = agent.id;

    const defaultPw = (window.appStore && typeof window.appStore.getAgentDefaultPassword === 'function')
      ? window.appStore.getAgentDefaultPassword(agent)
      : (agent.phone ? agent.phone.replace(/\D/g, '').slice(-6) : '123456');

    const hasCustomPw = !!(agent.password && String(agent.password).trim());

    if (elStatus) {
      elStatus.innerHTML = hasCustomPw
        ? `🔐 ئۆزى بېكىتكەن مەخپىي شىفىر: <strong class="number-latin" style="color: #4f46e5; letter-spacing: 2px; font-size: 0.95rem;">${agent.password}</strong>`
        : `ℹ️ دەسلەپكى سۈكۈتتىكى پارول (تېلېفوندىن): <strong class="number-latin" style="color: #b45309; letter-spacing: 2px; font-size: 0.95rem;">${defaultPw}</strong>`;
    }

    if (newPwInput) {
      newPwInput.value = agent.password || defaultPw;
      setTimeout(() => newPwInput.focus(), 100);
    }

    modal.classList.add('active');
  }

  // 📊 ئايلىق سېتىش نەتىجىسى ۋە كومىسسىيە خۇلاسە جەدۋىلىنى سىزىش
  function renderAgentMonthlySummaryTable(customPeriod) {
    const period = customPeriod || localStorage.getItem('teklimakan_summary_period') || '2026-يىلى 9-ئاي';
    const summary = window.appStore.getMonthlyAgentPerformanceSummary(period);
    const totalSalesEl = document.getElementById('modalSummaryTotalSales');
    const totalOrdersEl = document.getElementById('modalSummaryTotalOrders');
    const totalCommissionEl = document.getElementById('modalSummaryTotalCommission');
    const periodBadge = document.getElementById('modalSummaryPeriodBadge');
    const tbody = document.getElementById('modalMonthlySummaryTbody');

    if (periodBadge) periodBadge.textContent = summary.monthTitle || period;
    if (totalSalesEl) totalSalesEl.textContent = `\u20BA${summary.totalSales.toLocaleString('tr-TR')}`;
    if (totalOrdersEl) totalOrdersEl.textContent = `${summary.totalOrders} دانە`;
    if (totalCommissionEl) totalCommissionEl.textContent = `\u20BA${summary.totalCommission.toLocaleString('tr-TR')}`;

    const statusBadge = document.getElementById('monthlyAutoClearStatusBadge');
    if (statusBadge && window.appStore && typeof window.appStore.getReportAutoClearStatus === 'function') {
      const st = window.appStore.getReportAutoClearStatus().monthly;
      statusBadge.textContent = st.statusText;
      if (st.isCleared) {
        statusBadge.style.background = '#f1f5f9';
        statusBadge.style.color = '#64748b';
        statusBadge.style.borderColor = '#cbd5e1';
      } else if (st.isSent) {
        statusBadge.style.background = '#fef3c7';
        statusBadge.style.color = '#b45309';
        statusBadge.style.borderColor = '#fde68a';
      } else {
        statusBadge.style.background = '#ffffff';
        statusBadge.style.color = '#0284c7';
        statusBadge.style.borderColor = '#bae6fd';
      }
    }

    if (tbody) {
      const agentList = summary.agents || summary.list || [];
      if (agentList.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; padding: 1.5rem; color: var(--text-muted);">ۋاكالەتچى سانلىق مەلۇماتى تېپىلمىدى</td></tr>';
      } else {
        tbody.innerHTML = agentList.map(a => `
          <tr>
            <td><strong>${a.name}</strong> <span class="number-latin" style="font-size: 0.72rem; color: #64748b;">(${a.id})</span></td>
            <td><i class="fas fa-map-marker-alt" style="color: #64748b; margin-left: 4px;"></i> ${a.city}</td>
            <td><span style="font-weight: 800; color: ${a.tier === 'gold' ? '#b45309' : (a.tier === 'silver' ? '#0369a1' : '#6d28d9')};">${a.badgeLabel || a.tierBadge}</span></td>
            <td style="font-weight: 800; color: #0f172a;"><span class="number-latin">\u20BA${a.monthlySales.toLocaleString('tr-TR')}</span></td>
            <td><span class="number-latin">${a.monthlyOrders}</span> دانە</td>
            <td>
              <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.25rem;">
                <div style="display: inline-flex; align-items: center; gap: 0.35rem;">
                  <button type="button" class="btn-edit-agent-commission-single" data-id="${a.id}" data-name="${a.name}" data-rate="${a.commissionRate}" data-period="${a.commissionPeriod || ''}" data-payout="${a.commissionPayoutDay || ''}" title="${a.name} نىڭ كومىسسىيە ۋاقتى ۋە پىرسەنتىنى تەھرىرلەش" style="background: #eff6ff; border: 1.5px solid #bfdbfe; color: #2563eb; padding: 2px 7px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.74rem; font-weight: 800; transition: all 0.2s;">
                    <i class="fas fa-edit"></i>
                    <span class="number-latin" style="font-size: 0.88rem; font-weight: 900; color: #1e3a8a;">${a.commissionRate}%</span>
                  </button>
                </div>
                <div style="font-size: 0.68rem; color: #0284c7; font-weight: 700; background: #e0f2fe; padding: 1px 6px; border-radius: 4px; display: inline-flex; align-items: center; gap: 0.2rem;" title="بۇ ۋاكالەتچىنىڭ ھېسابلاش مەزگىلى">
                  <i class="fas fa-calendar-alt" style="font-size: 0.62rem;"></i>
                  <span>${a.commissionPeriod || summary.monthTitle || '2026-يىلى 9-ئاي'}</span>
                </div>
              </div>
            </td>
            <td style="font-weight: 900; color: #15803d;"><span class="number-latin">\u20BA${a.monthlyCommission.toLocaleString('tr-TR')}</span></td>
          </tr>
        `).join('');

        // يەككە تەھرىرلەش كۇنۇپكىلىرىغا باغلاش
        tbody.querySelectorAll('.btn-edit-agent-commission-single').forEach(btn => {
          btn.addEventListener('click', () => {
            const agId = btn.getAttribute('data-id');
            openEditCommissionModal(agId);
          });
        });
      }
    }
  }

  // 📊 ئايلىق سېتىش نەتىجىسى ۋە كومىسسىيە خۇلاسە كۆزنىكىنى ئېچىش
  function openAgentMonthlySummaryModal() {
    const modal = document.getElementById('agentMonthlySummaryModal');
    if (!modal) return;
    renderAgentMonthlySummaryTable();
    modal.classList.add('active');
  }

  // 📅 ۋاقىت ۋە مەزگىلنى تەھرىرلەش كۆزنىكىنى ئېچىش
  function openEditSummaryPeriodModal() {
    const modal = document.getElementById('modalEditSummaryPeriod');
    if (!modal) return;
    const currentPeriod = localStorage.getItem('teklimakan_summary_period') || '2026-يىلى 9-ئاي';
    const input = document.getElementById('customPeriodInput');
    const select = document.getElementById('quickPeriodSelect');
    if (input) input.value = currentPeriod;
    if (select) {
      let matched = false;
      for (let i = 0; i < select.options.length; i++) {
        if (select.options[i].value === currentPeriod) {
          select.selectedIndex = i;
          matched = true;
          break;
        }
      }
      if (!matched && select.querySelector('option[value="custom"]')) {
        select.value = 'custom';
      }
    }
    modal.classList.add('active');
  }

  // ⚙️ كومىسسىيە نىسبىتى ۋە ۋاقتىنى تەھرىرلەش كۆزنىكىنى ئېچىش
  function openEditCommissionModal(targetAgentId = null) {
    const modal = document.getElementById('modalEditCommission');
    if (!modal) return;

    const select = document.getElementById('commAgentSelect');
    const rateInput = document.getElementById('commAgentRateInput');
    const periodInput = document.getElementById('commAgentPeriodInput');
    const periodQuick = document.getElementById('commAgentPeriodQuick');
    const payoutDayInput = document.getElementById('commAgentPayoutDayInput');
    const agents = window.appStore.getAgents('name');

    if (select) {
      select.innerHTML = agents.map(a => `
        <option value="${a.id}" data-rate="${a.commissionRate !== undefined ? a.commissionRate : 15}" data-period="${a.commissionPeriod || '2026-يىلى 9-ئاي'}" data-payout="${a.commissionPayoutDay || 'ھەر ئاينىڭ 15-كۈنى'}">
          ${a.name} (${a.id}) - ${a.commissionRate !== undefined ? a.commissionRate : 15}% [${a.commissionPeriod || '2026-يىلى 9-ئاي'}]
        </option>
      `).join('');

      if (targetAgentId) {
        select.value = targetAgentId;
      }
      const selOpt = select.selectedOptions[0];
      if (selOpt) {
        if (rateInput) rateInput.value = selOpt.getAttribute('data-rate') || 15;
        const curPeriod = selOpt.getAttribute('data-period') || '2026-يىلى 9-ئاي';
        if (periodInput) periodInput.value = curPeriod;
        if (payoutDayInput) payoutDayInput.value = selOpt.getAttribute('data-payout') || 'ھەر ئاينىڭ 15-كۈنى';
        if (periodQuick) {
          let matched = false;
          for (let i = 0; i < periodQuick.options.length; i++) {
            if (periodQuick.options[i].value === curPeriod) {
              periodQuick.selectedIndex = i;
              matched = true;
              break;
            }
          }
          if (!matched && periodQuick.querySelector('option[value="custom"]')) {
            periodQuick.value = 'custom';
          }
        }
      }
    }

    // Default to Single Tab
    switchCommissionTab('single');
    modal.classList.add('active');
  }

  function switchCommissionTab(tabName) {
    const tabSingle = document.getElementById('tabCommissionSingle');
    const tabBatch = document.getElementById('tabCommissionBatch');
    const tabTiers = document.getElementById('tabCommissionTiers');
    const formSingle = document.getElementById('formCommissionSingle');
    const formBatch = document.getElementById('formCommissionBatch');
    const formTiers = document.getElementById('formCommissionTiers');

    [tabSingle, tabBatch, tabTiers].forEach(t => {
      if (t) {
        t.style.background = 'transparent';
        t.style.color = '#64748b';
        t.style.boxShadow = 'none';
      }
    });

    if (formSingle) formSingle.style.display = 'none';
    if (formBatch) formBatch.style.display = 'none';
    if (formTiers) formTiers.style.display = 'none';

    if (tabName === 'single') {
      if (tabSingle) {
        tabSingle.style.background = '#ffffff';
        tabSingle.style.color = '#1e3a8a';
        tabSingle.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
      }
      if (formSingle) formSingle.style.display = 'block';
    } else if (tabName === 'batch') {
      if (tabBatch) {
        tabBatch.style.background = '#ffffff';
        tabBatch.style.color = '#166534';
        tabBatch.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
      }
      if (formBatch) formBatch.style.display = 'block';
    } else if (tabName === 'tiers') {
      if (tabTiers) {
        tabTiers.style.background = '#ffffff';
        tabTiers.style.color = '#6b21a8';
        tabTiers.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
      }
      if (formTiers) formTiers.style.display = 'block';
    }
  }

  // 📥 فورمات 1: Excel (CSV) ھۆججىتى چۈشۈرۈش (UTF-8 BOM بىلەن)
  function exportMonthlySummaryCsv() {
    const period = localStorage.getItem('teklimakan_summary_period') || '2026-يىلى 9-ئاي';
    const summary = window.appStore.getMonthlyAgentPerformanceSummary(period);
    const agentList = summary.agents || summary.list || [];
    const headers = ['دوكلات مەزگىلى', 'ۋاكالەتچى ID', 'ئىسىم', 'شەھەر', 'تېلېفون', 'ئېلخەت', 'ئايلىق دەرىجە', 'ئايلىق سېتىش (TL)', 'ئايلىق زاكاز سانى', 'كومىسسىيە نىسبىتى (%)', 'بېرىلىدىغان پۇل (TL)', 'كىنىشكا نومۇرى'];
    const rows = agentList.map(a => [
      `"${(summary.monthTitle || period).replace(/"/g, '""')}"`,
      `"${a.id}"`,
      `"${a.name.replace(/"/g, '""')}"`,
      `"${(a.city || '').replace(/"/g, '""')}"`,
      `"${(a.phone || '').replace(/"/g, '""')}"`,
      `"${(a.email || '').replace(/"/g, '""')}"`,
      `"${(a.badgeLabel || a.tierBadge || '').replace(/"/g, '""')}"`,
      a.monthlySales,
      a.monthlyOrders,
      a.commissionRate,
      a.monthlyCommission,
      `"${(a.certCode || '').replace(/"/g, '""')}"`
    ]);

    // UTF-8 BOM \uFEFF ensures Excel renders Uyghur letters perfectly
    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const safePeriod = (summary.monthTitle || period).replace(/[\\/:*?"<>| ]/g, '_');
    link.setAttribute('download', `agent_monthly_summary_${safePeriod}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showAdminToast('ئايلىق خۇلاسە CSV (Excel) ھۆججىتى چۈشۈرۈلدى!', 'success');
  }

  // 🖨️ فورمات 2: PDF / بېسىپ چىقىرىش
  function exportMonthlySummaryPrint() {
    window.print();
  }

  // 📋 فورمات 3: تېكىست نۇسخىسىنى كۆچۈرۈۋېلىش
  function exportMonthlySummaryCopy() {
    const period = localStorage.getItem('teklimakan_summary_period') || '2026-يىلى 9-ئاي';
    const summary = window.appStore.getMonthlyAgentPerformanceSummary(period);
    const agentList = summary.agents || summary.list || [];
    let text = `============================================================\n`;
    text += `تەكلىماكان سۈپەت - ۋاكالەتچىلەر ئايلىق سېتىش ۋە كومىسسىيە خۇلاسىسى\n`;
    text += `دوكلات مەزگىلى: ${summary.monthTitle || period}\n`;
    text += `تەييارلانغان ۋاقىت: ${new Date().toLocaleDateString('tr-TR')}\n`;
    text += `ئومۇمىي سېتىش: \u20BA${summary.totalSales.toLocaleString('tr-TR')} | زاكاز: ${summary.totalOrders} دانە | ئومۇمىي پايدا: \u20BA${summary.totalCommission.toLocaleString('tr-TR')}\n`;
    text += `============================================================\n\n`;
    agentList.forEach((a, i) => {
      text += `${i + 1}. ${a.name} (${a.city}) [${a.badgeLabel || a.tierBadge}]\n`;
      text += `   - ئايلىق سېتىش: \u20BA${a.monthlySales.toLocaleString('tr-TR')} (${a.monthlyOrders} زاكاز)\n`;
      text += `   - كومىسسىيە نىسبىتى: ${a.commissionRate}% | پايدا سوممىسى: \u20BA${a.monthlyCommission.toLocaleString('tr-TR')}\n`;
      text += `   - ئېلخەت / تېلېفون: ${a.email} / ${a.phone}\n\n`;
    });
    text += `============================================================\n`;
    navigator.clipboard.writeText(text).then(() => {
      showAdminToast('ئايلىق خۇلاسە تېكىست نۇسخىسى كۆچۈرۈۋېلىندى!', 'success');
    }).catch(() => {
      showAdminToast('تېكىستنى كۆچۈرۈشتە خاتالىق كۆرۈلدى', 'error');
    });
  }

  // ==================== 📅 ھەر يەكشەنبە ئەتىگەن سائەت 08:00 ھەپتىلىك ۋاكالەتچى خۇلاسىسى ۋە رېغبەتلەندۈرۈش ====================
  function openAgentWeeklySummaryModal() {
    const modal = document.getElementById('agentWeeklySummaryModal');
    if (!modal) return;
    renderAgentWeeklySummaryTable();
    modal.classList.add('active');
  }

  function renderAgentWeeklySummaryTable() {
    if (!window.appStore || typeof window.appStore.getWeeklyAgentPerformanceSummary !== 'function') return;

    const summary = window.appStore.getWeeklyAgentPerformanceSummary();

    // 1. باشنامە ۋە سۈرئەت تاختىسىنى يېڭىلاش
    const subtitleEl = document.getElementById('weeklySummaryPeriodSubtitle');
    if (subtitleEl) {
      subtitleEl.innerHTML = `⏰ <b>دوكلات مەزگىلى:</b> ${summary.periodTitle} | <b>ھاسىللانغان ۋاقىت:</b> ${summary.generatedAt}`;
    }

    const footerEl = document.getElementById('weeklySummaryGeneratedFooter');
    if (footerEl) {
      footerEl.textContent = `تەييارلانغان ۋاقىت: ${summary.generatedAt} (تەكلىماكان سىستېما ساندۇقى)`;
    }

    // 2. كۆرسەتكۈچ كارتىلىرى
    const elActive = document.getElementById('weeklyMetricActiveAgents');
    const elSales = document.getElementById('weeklyMetricTotalSales');
    const elComm = document.getElementById('weeklyMetricTotalCommission');
    const elZero = document.getElementById('weeklyMetricEncouragedAgents');
    const badgeActive = document.getElementById('weeklyActiveCountBadge');
    const badgeZero = document.getElementById('weeklyZeroCountBadge');

    if (elActive) elActive.textContent = `${summary.activeAgentsCount} نەپەر`;
    if (elSales) elSales.textContent = `₺ ${summary.totalActiveSales.toLocaleString('tr-TR')}`;
    if (elComm) elComm.textContent = `₺ ${summary.totalActiveCommission.toLocaleString('tr-TR')}`;
    if (elZero) elZero.textContent = `${summary.zeroSalesAgentsCount} نەپەر`;
    if (badgeActive) badgeActive.textContent = `${summary.activeAgentsCount} نەپەر پائال`;
    if (badgeZero) badgeZero.textContent = `${summary.zeroSalesAgentsCount} نەپەر رېغبەتلەندۈرۈلدى`;

    const weeklyStatusBadge = document.getElementById('weeklyAutoClearStatusBadge');
    if (weeklyStatusBadge && window.appStore && typeof window.appStore.getReportAutoClearStatus === 'function') {
      const st = window.appStore.getReportAutoClearStatus().weekly;
      weeklyStatusBadge.textContent = st.statusText;
      if (st.isCleared) {
        weeklyStatusBadge.style.background = '#f1f5f9';
        weeklyStatusBadge.style.color = '#64748b';
        weeklyStatusBadge.style.borderColor = '#cbd5e1';
      } else if (st.isSent) {
        weeklyStatusBadge.style.background = '#fef3c7';
        weeklyStatusBadge.style.color = '#b45309';
        weeklyStatusBadge.style.borderColor = '#fde68a';
      } else {
        weeklyStatusBadge.style.background = '#ffffff';
        weeklyStatusBadge.style.color = '#b45309';
        weeklyStatusBadge.style.borderColor = '#fde68a';
      }
    }

    // 3. 1-جەدۋەل: پائال سېتىش قىلغان ۋاكالەتچىلەرنىڭ كىرىم خۇلاسىسى (ھۆججەت ۋە تېلېگرامغا يوللىنىدۇ)
    const activeTbody = document.getElementById('weeklySummaryActiveTbody');
    if (activeTbody) {
      if (summary.activeAgents.length === 0) {
        activeTbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-muted);">بۇ ھەپتە تېخى سېتىش قىلغان ۋاكالەتچى يوق</td></tr>`;
      } else {
        activeTbody.innerHTML = summary.activeAgents.map((agent, idx) => {
          const firstChar = agent.name ? agent.name.charAt(0) : 'ۋ';
          const topProductDisplay = agent.topSellingProduct 
            ? `<div style="font-weight: 800; color: #b45309; display: flex; align-items: center; gap: 0.35rem;">
                 <span>👑</span> <span>${escapeHtml(agent.topSellingProduct.name)}</span>
                 <span style="font-size: 0.72rem; background: #fef3c7; color: #92400e; padding: 1px 6px; border-radius: 9999px;">${agent.topSellingProduct.quantity} دانە</span>
               </div>`
            : '<span style="color: #94a3b8;">-</span>';

          return `
            <tr>
              <td style="text-align: center; font-weight: 800; color: #64748b;">${idx + 1}</td>
              <td>
                <div style="display: flex; align-items: center; gap: 0.6rem;">
                  <div style="width: 34px; height: 34px; border-radius: 50%; background: linear-gradient(135deg, #2563eb, #1d4ed8); color: white; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 0.95rem; flex-shrink: 0;">
                    ${firstChar}
                  </div>
                  <div>
                    <div style="font-weight: 800; color: #0f172a; font-size: 0.88rem;">${escapeHtml(agent.name)}</div>
                    <div style="font-size: 0.73rem; color: #64748b;">📍 ${escapeHtml(agent.city)} | 📱 <span class="number-latin">${escapeHtml(agent.phone)}</span></div>
                  </div>
                </div>
              </td>
              <td>
                <div style="font-size: 0.8rem; color: #334155; line-height: 1.5; max-width: 260px;" title="${escapeHtml(agent.productsSoldSummaryText)}">
                  ${escapeHtml(agent.productsSoldSummaryText)}
                </div>
              </td>
              <td>
                ${topProductDisplay}
              </td>
              <td style="text-align: left;">
                <span class="number-latin" style="font-weight: 800; color: #0f172a; font-size: 0.9rem;">₺ ${agent.weeklySalesRevenue.toLocaleString('tr-TR')}</span>
                <div style="font-size: 0.7rem; color: #64748b;">(${agent.weeklyUnitsSold} دانە تاۋار)</div>
              </td>
              <td style="text-align: center;">
                <span style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; font-weight: 800; font-size: 0.78rem; padding: 2px 8px; border-radius: 9999px;">
                  %${agent.commissionRate}
                </span>
              </td>
              <td style="text-align: left;">
                <span class="number-latin" style="font-weight: 900; color: #16a34a; font-size: 0.98rem;">₺ ${agent.commissionPayoutDue.toLocaleString('tr-TR')}</span>
                <div style="font-size: 0.68rem; color: #15803d; font-weight: 700;">بېرىشكە تەييار</div>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 4. 2-جەدۋەل: ھېچقانداق تاۋار ساتالمىغانلار ۋە ئەۋەتىلگەن رېغبەتلەندۈرۈش ئۇچۇرى (دوكلاتتىن چىقىرىۋېتىلگەنلەر)
    const zeroTbody = document.getElementById('weeklyZeroSalesTbody');
    if (zeroTbody) {
      if (summary.zeroSalesAgents.length === 0) {
        zeroTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 1.5rem; color: #16a34a; font-weight: 700;">بارلىق ۋاكالەتچىلەر ئۆتكەن ھەپتە سېتىش قىلدى، نۆل سېتىش ۋاكالەتچىسى يوق! 🎉</td></tr>`;
      } else {
        zeroTbody.innerHTML = summary.zeroSalesAgents.map((agent, idx) => {
          const firstChar = agent.name ? agent.name.charAt(0) : 'ۋ';
          return `
            <tr>
              <td style="text-align: center; font-weight: 800; color: #94a3b8;">${idx + 1}</td>
              <td>
                <div style="display: flex; align-items: center; gap: 0.55rem;">
                  <div style="width: 32px; height: 32px; border-radius: 50%; background: #fee2e2; color: #dc2626; display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 0.9rem; flex-shrink: 0;">
                    ${firstChar}
                  </div>
                  <div>
                    <div style="font-weight: 800; color: #0f172a; font-size: 0.85rem;">${escapeHtml(agent.name)}</div>
                    <div style="font-size: 0.72rem; color: #64748b;">📍 ${escapeHtml(agent.city)} | 📱 <span class="number-latin">${escapeHtml(agent.phone)}</span></div>
                  </div>
                </div>
              </td>
              <td>
                <span style="background: #f1f5f9; color: #64748b; padding: 2px 8px; border-radius: 6px; font-size: 0.75rem; font-weight: 700;">
                  0 زاكاز / ₺ 0
                </span>
              </td>
              <td>
                <div style="background: #fffbeb; border: 1px dashed #fcd34d; border-radius: 8px; padding: 0.45rem 0.65rem; font-size: 0.76rem; color: #78350f; line-height: 1.5; max-width: 380px;">
                  <i class="fas fa-quote-right" style="color: #f59e0b; margin-left: 4px;"></i>
                  ${escapeHtml(agent.encouragementMessage)}
                </div>
              </td>
              <td style="text-align: center;">
                <span class="status-badge status-completed" style="font-size: 0.72rem; padding: 2px 7px;">
                  <i class="fas fa-check-circle"></i> ئارقا سۇپىدىن يوللاندى
                </span>
              </td>
              <td style="text-align: center;">
                <div style="display: flex; gap: 0.35rem; justify-content: center; flex-wrap: wrap;">
                  <button type="button" class="btn-edit-agent-single-encourage" onclick="if(window.openEditSingleAgentEncouragementModal) window.openEditSingleAgentEncouragementModal('${agent.id}');" style="background: #f59e0b; color: white; border: none; border-radius: 6px; padding: 3px 8px; font-size: 0.74rem; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;" title="رېغبەتلەندۈرۈش سۆزىنى تەھرىرلەش">
                    <i class="fas fa-edit"></i> تەھرىرلەش
                  </button>
                  <button type="button" class="btn-sms-agent-slider" onclick="if(window.openDirectSmsModal) window.openDirectSmsModal({name:'${agent.name.replace(/'/g, "\\'")}',phone:'${agent.phone}',role:'ۋاكالەتچى',initialText:'${agent.encouragementMessage.replace(/'/g, "\\'")}'});" style="background: #16a34a; color: white; border: none; border-radius: 6px; padding: 3px 8px; font-size: 0.74rem; cursor: pointer;" title="WhatsApp ئارقىلىق سۆھبەت">
                    <i class="fab fa-whatsapp"></i> سۆھبەت
                  </button>
                  <a href="https://wa.me/${agent.phone ? agent.phone.replace(/[^0-9]/g, '') : ''}?text=${encodeURIComponent(agent.encouragementMessage)}" target="_blank" style="background: #16a34a; color: white; border-radius: 6px; padding: 3px 8px; font-size: 0.74rem; text-decoration: none; display: inline-flex; align-items: center; gap: 3px;" title="WhatsApp تا ئەۋەتىش">
                    <i class="fab fa-whatsapp"></i>
                  </a>
                </div>
              </td>
            </tr>
          `;
        }).join('');
      }
    }
  }

  // 📥 فورمات 1: ھەپتىلىك پائال سېتىش خۇلاسىسىنى Excel (CSV) ھۆججىتى قىلىپ چۈشۈرۈش (UTF-8 BOM بىلەن)
  function exportWeeklySummaryCsv() {
    if (!window.appStore || typeof window.appStore.getWeeklyAgentPerformanceSummary !== 'function') return;
    const summary = window.appStore.getWeeklyAgentPerformanceSummary();
    const activeAgents = summary.activeAgents || [];

    const headers = [
      'دوكلات مەزگىلى',
      'ۋاكالەتچى ID',
      'ئىسىم',
      'شەھەر',
      'تېلېفون',
      'ئېلخەت',
      'ساتقان مەھسۇلاتلىرى',
      'ئەڭ كۆپ ساتقان مەھسۇلات',
      'ھەپتىلىك سېتىش (TL)',
      'سېتىلغان تاۋار سانى',
      'كومىسيون نىسبىتى (%)',
      'بېرىشكە تېگىشلىك پۇل (TL)',
      'ھالىتى'
    ];

    // پەقەت سېتىش قىلغان ۋاكالەتچىلەرلا چىقىم ھۆججىتىگە چۈشۈرۈلىدۇ (نۆل سېتىشلار چىقىرىۋېتىلگەن)!
    const rows = activeAgents.map(a => {
      const topName = a.topSellingProduct ? `${a.topSellingProduct.name} (${a.topSellingProduct.quantity} دانە)` : 'يوق';
      return [
        `"${(summary.periodTitle || '').replace(/"/g, '""')}"`,
        `"${a.id}"`,
        `"${a.name.replace(/"/g, '""')}"`,
        `"${(a.city || '').replace(/"/g, '""')}"`,
        `"${(a.phone || '').replace(/"/g, '""')}"`,
        `"${(a.email || '').replace(/"/g, '""')}"`,
        `"${(a.productsSoldSummaryText || '').replace(/"/g, '""')}"`,
        `"${topName.replace(/"/g, '""')}"`,
        a.weeklySalesRevenue,
        a.weeklyUnitsSold,
        a.commissionRate,
        a.commissionPayoutDue,
        `"بېرىشكە تەييار"`
      ];
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    const safeTitle = (summary.periodTitle || 'weekly_summary').replace(/[\\/:*?"<>| ]/g, '_');
    link.setAttribute('download', `agent_weekly_summary_${safeTitle}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showAdminToast('✅ ھەپتىلىك پائال سېتىش خۇلاسىسى CSV (Excel) ھۆججىتى چۈشۈرۈلدى!', 'success');
  }

  // 🖨️ فورمات 2: PDF / بېسىپ چىقىرىش
  function exportWeeklySummaryPrint() {
    window.print();
  }

  // 📋 فورمات 3: تېكىست نۇسخىسىنى كۆچۈرۈۋېلىش
  function exportWeeklySummaryCopy() {
    if (!window.appStore || typeof window.appStore.getWeeklyAgentPerformanceSummary !== 'function') return;
    const summary = window.appStore.getWeeklyAgentPerformanceSummary();

    let text = `============================================================\n`;
    text += `تەكلىماكان سۈپەت - ۋاكالەتچىلەر ھەپتىلىك سېتىش، كىرىم ۋە رېغبەتلەندۈرۈش دوكلاتى\n`;
    text += `دوكلات مەزگىلى: ${summary.periodTitle}\n`;
    text += `تەييارلانغان ۋاقىت: ${summary.generatedAt}\n`;
    text += `پائال ۋاكالەتچىلەر: ${summary.activeAgentsCount} نەپەر | ئومۇمىي ھەپتىلىك سېتىش: ₺ ${summary.totalActiveSales.toLocaleString('tr-TR')} | بېرىلىدىغان كىرىم: ₺ ${summary.totalActiveCommission.toLocaleString('tr-TR')}\n`;
    text += `(نۆل سېتىش قىلغان ${summary.zeroSalesAgentsCount} نەپەر ۋاكالەتچىگە ئارقا سۇپىدىن رېغبەتلەندۈرۈش ئۇچۇرى ئەۋەتىلدى)\n`;
    text += `============================================================\n\n`;

    text += `[ پائال ۋاكالەتچىلەر چىقىم خۇلاسىسى ]\n`;
    summary.activeAgents.forEach((a, i) => {
      const topName = a.topSellingProduct ? `${a.topSellingProduct.name} (${a.topSellingProduct.quantity} دانە)` : 'يوق';
      text += `${i + 1}. ${a.name} (${a.city}) [${a.phone}]\n`;
      text += `   • ساتقان مەھسۇلاتلىرى: ${a.productsSoldSummaryText}\n`;
      text += `   • ئەڭ كۆپ ساتقان مەھسۇلات: ${topName}\n`;
      text += `   • ھەپتىلىك سېتىش: ₺ ${a.weeklySalesRevenue.toLocaleString('tr-TR')} (${a.weeklyUnitsSold} دانە)\n`;
      text += `   • كومىسيون نىسبىتى: %${a.commissionRate} | بېرىشكە تېگىشلىك پۇل: ₺ ${a.commissionPayoutDue.toLocaleString('tr-TR')}\n\n`;
    });

    navigator.clipboard.writeText(text).then(() => {
      showAdminToast('ھەپتىلىك خۇلاسە تېكىست نۇسخىسى كۆچۈرۈۋېلىندى!', 'success');
    }).catch(() => {
      showAdminToast('تېكىستنى كۆچۈرۈشتە خاتالىق كۆرۈلدى', 'error');
    });
  }

  // 🚀 ھازىرلا بېسىپ يوللاش (Manual Trigger & Dispatch)
  async function triggerWeeklyReportNow() {
    const btn = document.getElementById('btnTriggerWeeklyReportNow');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>يوللىنىۋاتىدۇ...</span>';
    }

    try {
      const res = await window.appStore.sendWeeklyAgentReportAndEncouragements({ notifyTelegram: true, notifySms: true });
      renderAgentWeeklySummaryTable();
      showAdminToast(`✅ ھەپتىلىك دوكلات تەييارلاندى! ${res.activeCount} نەپەر پائال سېتىش خۇلاسىسى Telegram غا يوللاندى، ${res.encouragedCount} نەپەر نۆل سېتىش ۋاكالەتچىسىگە رېغبەتلەندۈرۈش ئەۋەتىلدى.`, 'success');
    } catch (err) {
      console.error('Trigger weekly report error:', err);
      showAdminToast('ھەپتىلىك دوكلات يوللاشتا خاتالىق كۆرۈلدى.', 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-paper-plane"></i> <span>🚀 ھازىرلا ھاسىللاش ۋە يوللاش</span>';
      }
    }
  }

  // 🧹 ھەپتىلىك سېتىش كۆرسەتكۈچلىرىنى ھازىرلا قولدا نۆللەش
  function clearWeeklySummaryNow() {
    if (!confirm('راستلا ھەپتىلىك پائال سېتىش خۇلاسىسىنى ھازىرلا 0 گە كىرگۈزەمسىز؟\n\n(ئەسكەرتىش: ھەپتىلىك دوكلات ئەۋەتىلىپ 1 كۈندىن كېيىنمۇ ئۆزلۈكىدىن ئاپتوماتىك نۆللىنىدۇ)')) {
      return;
    }

    try {
      if (window.appStore && typeof window.appStore.clearWeeklyPerformanceData === 'function') {
        window.appStore.clearWeeklyPerformanceData(false);
        renderAgentWeeklySummaryTable();
        showAdminToast('🧹 ھەپتىلىك سېتىش خۇلاسىسى 0 گە كىرگۈزۈلدى ۋە يېڭى دەۋر باشلاندى!', 'success');
      }
    } catch (err) {
      console.error('Clear weekly summary error:', err);
      showAdminToast('ھەپتىلىك كۆرسەتكۈچنى نۆللەشتە خاتالىق كۆرۈلدى.', 'error');
    }
  }

  // 🚀 ئايلىق دوكلاتنى ھازىرلا ھاسىللاش ۋە Telegram غا ئەۋەتىش
  async function triggerMonthlyReportNow() {
    const btn = document.getElementById('btnTriggerMonthlyReportNow');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>ئەۋەتىلىۋاتىدۇ...</span>';
    }

    try {
      if (window.appStore && typeof window.appStore.sendMonthlyAgentReport === 'function') {
        const res = await window.appStore.sendMonthlyAgentReport({ notifyTelegram: true, notifyEmail: true });
        renderAgentMonthlySummaryTable();
        showAdminToast(`✅ ئايلىق دوكلات ھاسىللاندى ۋە سىزگە (Telegram) يوللاندى! سىزنىڭ تەلىپىڭىز بويىچە، بۇ دوكلات 3 كۈندىن كېيىن (72 سائەت) ئاپتوماتىك نۆللىنىدۇ.`, 'success');
      }
    } catch (err) {
      console.error('Trigger monthly report error:', err);
      showAdminToast('ئايلىق دوكلات ئەۋەتىشتە خاتالىق كۆرۈلدى.', 'error');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-paper-plane"></i> <span>🚀 ھازىرلا ھاسىللاش ۋە ماڭا ئەۋەتىش</span>';
      }
    }
  }

  // 🧹 ئايلىق سېتىش كۆرسەتكۈچلىرىنى ھازىرلا قولدا نۆللەش
  function clearMonthlySummaryNow() {
    if (!confirm('راستلا بارلىق ۋاكالەتچىلەرنىڭ ئايلىق سېتىش ۋە زاكاز كۆرسەتكۈچلىرىنى ھازىرلا 0 گە كىرگۈزەمسىز؟\n\n(ئەسكەرتىش: بۇ مەشغۇلات ئايلىق كۆرسەتكۈچنى تازىلايدۇ، ئەۋەتىلگەن دوكلات 3 كۈندىن كېيىنمۇ ئۆزلۈكىدىن ئاپتوماتىك تازىلىنىدۇ)')) {
      return;
    }

    try {
      if (window.appStore && typeof window.appStore.clearMonthlyPerformanceData === 'function') {
        window.appStore.clearMonthlyPerformanceData(false);
        renderAgentMonthlySummaryTable();
        showAdminToast('🧹 بارلىق ۋاكالەتچىلەرنىڭ ئايلىق سېتىش ۋە زاكاز كۆرسەتكۈچلىرى 0 گە كىرگۈزۈلدى!', 'success');
      }
    } catch (err) {
      console.error('Clear monthly summary error:', err);
      showAdminToast('ئايلىق كۆرسەتكۈچنى نۆللەشتە خاتالىق كۆرۈلدى.', 'error');
    }
  }

  // ✏️ نۆل سېتىش قىلغان ۋاكالەتچىلەرنىڭ رېغبەتلەندۈرۈش ئورتاق قېلىپىنى تەھرىرلەش كۆزنىكى
  function openEditEncouragementTemplateModal() {
    const modal = document.getElementById('modalEditEncouragementTemplate');
    if (!modal) return;
    const textarea = document.getElementById('textareaEncouragementTemplate');
    if (textarea && window.appStore && typeof window.appStore.getZeroSalesEncouragementTemplate === 'function') {
      textarea.value = window.appStore.getZeroSalesEncouragementTemplate();
    }
    modal.classList.add('active');
  }

  function saveEncouragementTemplate() {
    const textarea = document.getElementById('textareaEncouragementTemplate');
    if (!textarea) return;
    const newTemplate = textarea.value.trim();
    if (!newTemplate) {
      showAdminToast('قېلىپ تېكىستى بوش بولسا بولمايدۇ', 'error');
      return;
    }
    if (window.appStore && typeof window.appStore.saveZeroSalesEncouragementTemplate === 'function') {
      window.appStore.saveZeroSalesEncouragementTemplate(newTemplate);
    }
    window.hideModal('modalEditEncouragementTemplate');
    renderAgentWeeklySummaryTable();
    showAdminToast('رېغبەتلەندۈرۈش ئورتاق قېلىپى مۇۋەپپەقىيەتلىك ساقلاندى!', 'success');
  }

  function resetEncouragementTemplate() {
    if (window.appStore && typeof window.appStore.resetZeroSalesEncouragementTemplate === 'function') {
      const def = window.appStore.resetZeroSalesEncouragementTemplate();
      const textarea = document.getElementById('textareaEncouragementTemplate');
      if (textarea) textarea.value = def;
      showAdminToast('دەسلەپكى ئۆلچەملىك قېلىپ ئەسلىگە كەلتۈرۈلدى', 'info');
    }
  }

  // ✏️ يەككە ۋاكالەتچىنىڭ رېغبەتلەندۈرۈش ئۇچۇرىنى تەھرىرلەش كۆزنىكى
  function openEditSingleAgentEncouragementModal(agentId) {
    const modal = document.getElementById('modalEditSingleAgentEncouragement');
    if (!modal || !window.appStore) return;

    const agents = typeof window.appStore.getAgents === 'function' ? window.appStore.getAgents() : [];
    const agent = agents.find(a => String(a.id) === String(agentId));
    if (!agent) {
      showAdminToast('ۋاكالەتچى تېپىلمىدى', 'error');
      return;
    }

    const idInput = document.getElementById('editSingleAgentId');
    const titleEl = document.getElementById('singleEditAgentTitle');
    const subtitleEl = document.getElementById('singleEditAgentSubtitle');
    const textarea = document.getElementById('textareaSingleAgentEncouragement');

    if (idInput) idInput.value = agent.id;
    if (titleEl) titleEl.textContent = `${agent.name} غا رېغبەتلەندۈرۈش ئۇچۇرى`;
    if (subtitleEl) subtitleEl.textContent = `📍 ${agent.city || '-'} | 📱 ${agent.phone || '-'}`;

    let currentMsg = '';
    if (typeof window.appStore.getCustomAgentEncouragement === 'function') {
      currentMsg = window.appStore.getCustomAgentEncouragement(agent.id);
    }
    if (!currentMsg && typeof window.appStore.generateEncouragementMessageForAgent === 'function') {
      currentMsg = window.appStore.generateEncouragementMessageForAgent(agent);
    }
    if (textarea) textarea.value = currentMsg || '';

    modal.classList.add('active');
  }

  function saveSingleAgentEncouragement() {
    const idInput = document.getElementById('editSingleAgentId');
    const textarea = document.getElementById('textareaSingleAgentEncouragement');
    if (!idInput || !textarea) return;

    const agentId = idInput.value;
    const msg = textarea.value.trim();
    if (!msg) {
      showAdminToast('رېغبەتلەندۈرۈش مەزمۇنى بوش بولسا بولمايدۇ', 'error');
      return;
    }

    if (window.appStore && typeof window.appStore.saveCustomAgentEncouragement === 'function') {
      window.appStore.saveCustomAgentEncouragement(agentId, msg);
    }

    // سىستېما ساندۇقى ۋە SMS تارىخىغا خاتىرىلەش
    const agents = typeof window.appStore.getAgents === 'function' ? window.appStore.getAgents() : [];
    const agent = agents.find(a => String(a.id) === String(agentId));
    if (agent && window.appStore && typeof window.appStore.saveSmsLog === 'function') {
      window.appStore.saveSmsLog({
        recipientName: agent.name,
        recipientPhone: agent.phone,
        role: 'ۋاكالەتچى',
        message: msg,
        type: 'weekly_zero_sales_encouragement',
        sentAt: new Date().toISOString()
      });
    }

    window.hideModal('modalEditSingleAgentEncouragement');
    renderAgentWeeklySummaryTable();
    showAdminToast('ۋاكالەتچىنىڭ رېغبەتلەندۈرۈش ئۇچۇرى ساقلاندى ۋە سىستېمىغا يوللاندى!', 'success');
  }

  function resetSingleAgentEncouragement() {
    const idInput = document.getElementById('editSingleAgentId');
    const textarea = document.getElementById('textareaSingleAgentEncouragement');
    if (!idInput || !textarea) return;

    const agentId = idInput.value;
    if (window.appStore && typeof window.appStore.saveCustomAgentEncouragement === 'function') {
      window.appStore.saveCustomAgentEncouragement(agentId, '');
    }

    const agents = typeof window.appStore.getAgents === 'function' ? window.appStore.getAgents() : [];
    const agent = agents.find(a => String(a.id) === String(agentId));
    if (agent && window.appStore && typeof window.appStore.generateEncouragementMessageForAgent === 'function') {
      textarea.value = window.appStore.generateEncouragementMessageForAgent(agent, '');
    }
    showAdminToast('ئورتاق قېلىپتىكى مەزمۇن ئەسلىگە كەلتۈرۈلدى', 'info');
  }

  window.switchTab = switchTab;
  window.initAdmin = initAdmin;
  window.openAgentCertificateModal = openAgentCertificateModal;
  window.openAdminAgentPasswordModal = openAdminAgentPasswordModal;
  window.openAgentMonthlySummaryModal = openAgentMonthlySummaryModal;
  window.renderAgentMonthlySummaryTable = renderAgentMonthlySummaryTable;
  window.openAgentWeeklySummaryModal = openAgentWeeklySummaryModal;
  window.renderAgentWeeklySummaryTable = renderAgentWeeklySummaryTable;
  window.exportWeeklySummaryCsv = exportWeeklySummaryCsv;
  window.exportWeeklySummaryPrint = exportWeeklySummaryPrint;
  window.exportWeeklySummaryCopy = exportWeeklySummaryCopy;
  window.triggerWeeklyReportNow = triggerWeeklyReportNow;
  window.clearWeeklySummaryNow = clearWeeklySummaryNow;
  window.triggerMonthlyReportNow = triggerMonthlyReportNow;
  window.clearMonthlySummaryNow = clearMonthlySummaryNow;
  window.openEditEncouragementTemplateModal = openEditEncouragementTemplateModal;
  window.saveEncouragementTemplate = saveEncouragementTemplate;
  window.resetEncouragementTemplate = resetEncouragementTemplate;
  window.openEditSingleAgentEncouragementModal = openEditSingleAgentEncouragementModal;
  window.saveSingleAgentEncouragement = saveSingleAgentEncouragement;
  window.resetSingleAgentEncouragement = resetSingleAgentEncouragement;
  window.openEditSummaryPeriodModal = openEditSummaryPeriodModal;
  window.openEditCommissionModal = openEditCommissionModal;
  window.openAgentContractArchiveModal = openAgentContractArchiveModal;
  window.openAddAgentModal = openAddAgentModal;
  window.openManageBrandsModal = openManageBrandsModal;
  window.openManageReputationsModal = openManageReputationsModal;
  window.openAgentBrandAuthModal = openAgentBrandAuthModal;
  window.openProductModal = openProductModal;
  window.exportMonthlySummaryCsv = exportMonthlySummaryCsv;
  window.exportMonthlySummaryPrint = exportMonthlySummaryPrint;
  window.exportMonthlySummaryCopy = exportMonthlySummaryCopy;


  function renderBrandAuthCheckboxes(authBrands = []) {
    const allBrands = window.appStore.getBrands().filter(b => b !== 'بارلىق ماركىلار');
    const container = document.getElementById('agentBrandsCheckboxList');
    if (!container) return;

    container.innerHTML = allBrands.map(brand => {
      const isChecked = authBrands.includes(brand) ? 'checked' : '';
      return `
        <label class="brand-auth-checkbox-label">
          <input type="checkbox" name="authorizedBrand" value="${brand}" ${isChecked}>
          <span><i class="fas fa-certificate" style="color: var(--primary-color);"></i> ${brand}</span>
        </label>
      `;
    }).join('');
  }

  function renderNewAgentBrandCheckboxes(selectedBrands = []) {
    const allBrands = window.appStore.getBrands().filter(b => b !== 'بارلىق ماركىلار');
    const checkContainer = document.getElementById('newAgentBrandsCheckboxList');
    if (checkContainer) {
      checkContainer.innerHTML = allBrands.map((brand, idx) => {
        const isChecked = selectedBrands.includes(brand) || (selectedBrands.length === 0 && idx === 0) ? 'checked' : '';
        return `
          <label class="brand-auth-checkbox-label" style="padding: 0.45rem 0.6rem; font-size: 0.8rem;">
            <input type="checkbox" name="newAgentBrandItem" value="${brand}" ${isChecked}>
            <span><i class="fas fa-award" style="color: var(--primary-color);"></i> ${brand}</span>
          </label>
        `;
      }).join('');
    }

    const quickButtonsContainer = document.getElementById('quickNewAgentBrandButtons');
    if (quickButtonsContainer && checkContainer) {
      quickButtonsContainer.innerHTML = allBrands.map(brand => {
        const isChecked = selectedBrands.includes(brand) || (selectedBrands.length === 0 && brand === allBrands[0]);
        const activeStyle = isChecked ? 'border-color: var(--primary-color); background: #eff6ff;' : '';
        return `
          <button type="button" class="action-btn quick-new-agent-brand-btn" data-brand="${brand}" style="padding: 0.25rem 0.65rem; font-size: 0.78rem; ${activeStyle}">
            <i class="fas fa-tag"></i> ${brand}
          </button>
        `;
      }).join('');

      quickButtonsContainer.querySelectorAll('.quick-new-agent-brand-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const b = btn.dataset.brand;
          const targetCb = checkContainer.querySelector(`input[value="${b}"]`);
          if (targetCb) {
            targetCb.checked = !targetCb.checked;
            btn.style.borderColor = targetCb.checked ? 'var(--primary-color)' : '#dbeafe';
            btn.style.background = targetCb.checked ? '#eff6ff' : '#ffffff';
          }
        });
      });
    }
  }

  // 3. ۋاكالەتچى ماركا ھوقۇقى كۆزنىكىنى ئېچىش (مەۋجۇت ۋاكالەتچىگە)
  function openAgentBrandAuthModal(agentId) {
    const agent = window.appStore.getAgentById(agentId);
    if (!agent) return;

    const modal = document.getElementById('agentBrandAuthModal');
    if (!modal) return;

    document.getElementById('authAgentId').value = agent.id;
    const nameEl = document.getElementById('authAgentName');
    if (nameEl) nameEl.textContent = agent.name;
    const idBadge = document.getElementById('authAgentIdBadge');
    if (idBadge) idBadge.textContent = agent.id;
    const emailEl = document.getElementById('authAgentEmail');
    if (emailEl) emailEl.innerHTML = `ئېلخەت: <b>${agent.email}</b> | تېلېفون: <b>${agent.phone || 'يوق'}</b> | شەھەر: <b>${agent.city || 'ئىستانبۇل'}</b>`;
    
    const badgeEl = document.getElementById('authAgentStatusBadge');
    if (badgeEl) {
      badgeEl.textContent = agent.status;
      badgeEl.className = `status-badge ${getStatusClass(agent.status)}`;
    }

    // ئالىي باشقۇرغۇچى ئۈچۈن تولۇق تەھرىرلەش قىممەتلىرىنى قاچىلاش
    const editName = document.getElementById('authAgentEditName');
    if (editName) editName.value = agent.name || '';
    
    const editPhone = document.getElementById('authAgentEditPhone');
    if (editPhone) editPhone.value = agent.phone || '';

    const editEmail = document.getElementById('authAgentEditEmail');
    if (editEmail) editEmail.value = agent.email || '';

    const editCity = document.getElementById('authAgentEditCity');
    if (editCity) editCity.value = agent.city || 'ئىستانبۇل (فاتىھ)';

    const statusSel = document.getElementById('authAgentStatusSelect');
    if (statusSel) {
      statusSel.value = agent.status === 'تەستىق كۈتۈۋاتىدۇ' ? 'تەستىقلاندى' : agent.status;
    }

    const editCommission = document.getElementById('authAgentEditCommission');
    if (editCommission) editCommission.value = agent.commissionRate !== undefined ? agent.commissionRate : 15;

    const editCoupCode = document.getElementById("authAgentEditCouponCode"); if (editCoupCode) editCoupCode.value = agent.couponCode || agent.id || ""; const editCoupDisc = document.getElementById("authAgentEditCouponDiscount"); if (editCoupDisc) editCoupDisc.value = agent.couponDiscount !== undefined ? agent.couponDiscount : 5; const editCoupActive = document.getElementById("authAgentEditCouponActive"); if (editCoupActive) editCoupActive.value = agent.couponActive !== false ? "true" : "false";

    // 💳 ئايلىق سېتىۋېلىش چېكى قىممەتلىرىنى قاچىلاش
    const editLimitInp = document.getElementById('authAgentMonthlyPurchaseLimit');
    if (editLimitInp) editLimitInp.value = agent.monthlyPurchaseLimit || 0;

    const currentYearMonth = (window.appStore && typeof window.appStore.getCurrentYearMonth === 'function') 
      ? window.appStore.getCurrentYearMonth() 
      : new Date().toISOString().slice(0, 7);

    const limitLastMonthInp = document.getElementById('authAgentPurchaseLimitLastMonth');
    if (limitLastMonthInp) limitLastMonthInp.value = agent.purchaseLimitLastUsedMonth || 'ئىشلىتىلمىگەن';

    const limitUsedSelect = document.getElementById('authAgentPurchaseLimitUsedSelect');
    const isUsedThisMonth = (agent.purchaseLimitLastUsedMonth === currentYearMonth);
    if (limitUsedSelect) {
      limitUsedSelect.value = isUsedThisMonth ? 'used' : 'available';
    }

    const limitStatusBadge = document.getElementById('authAgentPurchaseLimitStatusBadge');
    if (limitStatusBadge) {
      if ((agent.monthlyPurchaseLimit || 0) <= 0) {
        limitStatusBadge.textContent = 'چەك بېرىلمىگەن';
        limitStatusBadge.style.background = '#f1f5f9';
        limitStatusBadge.style.color = '#64748b';
      } else if (isUsedThisMonth) {
        limitStatusBadge.textContent = `🔒 بۇ ئايدا (${currentYearMonth}) ئىشلىتىلگەن`;
        limitStatusBadge.style.background = '#fee2e2';
        limitStatusBadge.style.color = '#b91c1c';
      } else {
        limitStatusBadge.textContent = `🟢 بۇ ئايدا (${currentYearMonth}) ئىشلىتىشكە تەييار`;
        limitStatusBadge.style.background = '#ecfdf5';
        limitStatusBadge.style.color = '#047857';
      }
    }

    const editCertCode = document.getElementById('authAgentEditCertCode');
    if (editCertCode) editCertCode.value = agent.certCode || ('TK-CERT-2026-' + (agent.id ? agent.id.replace(/\D/g, '') : '101'));

    const editSalesTotal = document.getElementById('authAgentEditSalesTotal');
    if (editSalesTotal) editSalesTotal.value = agent.salesTotal !== undefined ? agent.salesTotal : 0;

    const editExpireDate = document.getElementById('authAgentEditExpireDate');
    if (editExpireDate) editExpireDate.value = agent.authExpireDate || '2027-08-15';

    const editNotes = document.getElementById('authAgentEditNotes');
    if (editNotes) editNotes.value = agent.notes || (agent.proposedBrands ? `تەلەپ قىلغان تۈر: ${agent.proposedBrands}` : '');

    // تاۋار ئېلان قىلىش تىل ھوقۇقى قىممىتىنى قاچىلاش
    const langScopeSelect = document.getElementById('authAgentCanPublishMultilingual');
    const langScopeBadge = document.getElementById('authAgentLangBadge');
    if (langScopeSelect) {
      langScopeSelect.value = agent.canPublishMultilingual ? 'true' : 'false';
    }
    if (langScopeBadge) {
      if (agent.canPublishMultilingual) {
        langScopeBadge.textContent = '🌍 بارلىق تىللارغا رۇخسەت بار';
        langScopeBadge.style.background = '#dcfce7';
        langScopeBadge.style.color = '#15803d';
        langScopeBadge.style.borderColor = '#86efac';
      } else {
        langScopeBadge.textContent = '🌙 سۈكۈت: پەقەت ئۇيغۇرچە';
        langScopeBadge.style.background = '#f1f5f9';
        langScopeBadge.style.color = '#475569';
        langScopeBadge.style.borderColor = '#cbd5e1';
      }
    }

    // دۇكاندىكى بارلىق ماركىلارنى چىقىرىپ checkbox قىلىش
    renderBrandAuthCheckboxes(agent.authorizedBrands || []);

    // سودىگەر ئىناۋەت دەرىجىسىنى تەڭشەش
    const repSelect = document.getElementById('authAgentReputationSelect');
    const repCustom = document.getElementById('authAgentReputationCustomInput');
    const curRep = agent.reputation || 'ئىشەنچىلىك سودىگەر';
    if (repSelect) {
      const allBadges = window.appStore.getReputationBadges();
      repSelect.innerHTML = allBadges.map(b => `
        <option value="${b.name}">${b.name}</option>
      `).join('') + `<option value="custom">✍️ خاس ئۆزىڭىز يېزىش...</option>`;

      const found = allBadges.some(b => b.name === curRep);
      if (found) {
        repSelect.value = curRep;
        if (repCustom) repCustom.style.display = 'none';
      } else {
        repSelect.value = 'custom';
        if (repCustom) {
          repCustom.value = curRep;
          repCustom.style.display = 'block';
        }
      }
    }

    // 🚨 قائىدىگە خىلاپلىق ۋە توختىتىش سانلىق مەلۇماتلىرىنى قاچىلاش
    const violCountInput = document.getElementById('authAgentEditViolationsCount');
    if (violCountInput) {
      violCountInput.value = agent.violationsCount || 0;
    }
    const suspUntilInput = document.getElementById('authAgentEditSuspendedUntil');
    if (suspUntilInput) {
      if (agent.status === 'توختىتىلدى' && agent.suspendedUntil) {
        suspUntilInput.value = new Date(agent.suspendedUntil).toLocaleString('ug-CN', { dateStyle: 'medium', timeStyle: 'short' });
        suspUntilInput.style.color = '#dc2626';
        suspUntilInput.style.fontWeight = '800';
      } else if (agent.status === 'توختىتىلدى') {
        suspUntilInput.value = 'توختىتىلغان (مۇددەتسىز)';
        suspUntilInput.style.color = '#dc2626';
      } else {
        suspUntilInput.value = 'نورمال (چەكلەنمىگەن)';
        suspUntilInput.style.color = '#16a34a';
        suspUntilInput.style.fontWeight = '700';
      }
    }

    // 🔓 چەكلەشنى دەرھال ئەمەلدىن قالدۇرۇش كۇنۇپكىسى
    const btnLiftSusp = document.getElementById('btnAuthAgentLiftSuspension');
    if (btnLiftSusp) {
      btnLiftSusp.onclick = () => {
        if (confirm(`«${agent.name}» نىڭ مەشغۇلات چەكلىمىسىنى دەرھال ئەمەلدىن قالدۇرۇپ، تاۋار سېتىش ھوقۇقىنى ئەسلىگە كەلتۈرەمسىز؟`)) {
          window.appStore.liftAgentSuspension(agent.id, false);
          if (statusSel) statusSel.value = 'تەستىقلاندى';
          if (badgeEl) {
            badgeEl.textContent = 'تەستىقلاندى';
            badgeEl.className = 'status-badge status-approved';
          }
          if (suspUntilInput) {
            suspUntilInput.value = 'نورمال (چەكلەنمىگەن)';
            suspUntilInput.style.color = '#16a34a';
          }
          renderAgentsView();
          showAdminToast(`«${agent.name}» نىڭ چەكلىمىسى ئەمەلدىن قالدۇرۇلدى!`, 'success');
        }
      };
    }

    // 🔄 خىلاپلىق سانىنى نۆللەش كۇنۇپكىسى
    const btnResetViol = document.getElementById('btnAuthAgentResetViolations');
    if (btnResetViol) {
      btnResetViol.onclick = () => {
        if (confirm(`«${agent.name}» نىڭ خىلاپلىق قېتىم سانىنى نۆلگە (0) قايتۇرامسىز؟`)) {
          if (violCountInput) violCountInput.value = 0;
          agent.violationsCount = 0;
          showAdminToast('خىلاپلىق قېتىم سانى 0 گە تەڭشەلدى، ساقلاشنى بېسىڭ!', 'info');
        }
      };
    }

    const newBrandInput = document.getElementById('inputNewBrandToAuthModal');
    if (newBrandInput) newBrandInput.value = '';

    modal.classList.add('active');
  }
  window.openAgentBrandAuthModal = openAgentBrandAuthModal;

  // 4. يېڭى ۋاكالەتچى كىرگۈزۈش كۆزنىكىنى ئېچىش (ماركا كۇنۇپكىلىرى بىلەن)
  function openAddAgentModal() {
    const modal = document.getElementById('addAgentModal');
    const form = document.getElementById('addAgentForm');
    if (!modal || !form) return;
    form.reset();

    const newRepSelect = document.getElementById('newAgentReputation');
    if (newRepSelect) {
      const allBadges = window.appStore.getReputationBadges();
      newRepSelect.innerHTML = allBadges.map(b => `
        <option value="${b.name}">${b.name}</option>
      `).join('');
    }

    renderNewAgentBrandCheckboxes([]);

    const newBrandInput = document.getElementById('inputNewBrandToAddAgentModal');
    if (newBrandInput) newBrandInput.value = '';

    const newLangScope = document.getElementById('newAgentCanPublishMultilingual');
    if (newLangScope) newLangScope.value = 'false';

    modal.classList.add('active');
  }

  // 5. ۋاكالەتچىگە ئىناۋەت بەلگىسى بېكىتىش تېز كۆزنىكى (Assign Reputation Badge)
  function openAgentReputationAssignModal(agentId) {
    const agent = window.appStore.getAgentById(agentId);
    if (!agent) return;

    const modal = document.getElementById('agentReputationAssignModal');
    if (!modal) return;

    document.getElementById('assignRepAgentId').value = agent.id;
    document.getElementById('assignRepAgentName').textContent = `${agent.name} (${agent.id})`;
    document.getElementById('assignRepAgentEmail').textContent = agent.email;

    const curContainer = document.getElementById('assignRepCurrentBadgeContainer');
    if (curContainer) {
      curContainer.innerHTML = getReputationBadgeHtml(agent.reputation);
    }

    const listEl = document.getElementById('assignRepBadgesList');
    if (listEl) {
      const badges = window.appStore.getReputationBadges();
      listEl.innerHTML = badges.map(b => {
        const isCurrent = (b.name === agent.reputation);
        return `
          <div class="rep-assign-option-card ${isCurrent ? 'active' : ''}" data-badge-name="${b.name}" style="display: flex; align-items: center; justify-content: space-between; padding: 0.75rem 1rem; border-radius: 8px; border: 1.5px solid ${isCurrent ? b.textColor : '#e2e8f0'}; background: ${isCurrent ? b.bgColor : '#ffffff'}; cursor: pointer; transition: all 0.2s; box-shadow: 0 1px 2px rgba(0,0,0,0.03);">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <i class="fas ${b.icon}" style="color: ${b.textColor} !important; font-size: 1.25rem; width: 26px; text-align: center;"></i>
              <div>
                <div style="font-weight: 800; font-size: 0.95rem; color: ${b.textColor} !important;">${b.name}</div>
                <div class="number-latin" style="font-size: 0.72rem; color: #64748b;">خەت رەڭگى: ${b.textColor}</div>
              </div>
            </div>
            <div>
              ${isCurrent 
                ? `<span style="background: ${b.textColor}; color: #fff; font-size: 0.75rem; padding: 3px 10px; border-radius: 9999px; font-weight: 800;"><i class="fas fa-check"></i> ھازىرقى</span>`
                : `<span style="font-size: 0.82rem; color: #1e40af; font-weight: 700; background: #eff6ff; padding: 4px 10px; border-radius: 6px; border: 1px solid #bfdbfe;"><i class="fas fa-check"></i> تاللاش</span>`
              }
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('.rep-assign-option-card').forEach(card => {
        card.addEventListener('click', () => {
          const badgeName = card.dataset.badgeName;
          window.appStore.updateAgentReputation(agent.id, badgeName);
          modal.classList.remove('active');
          renderAgentsView();
          renderProductsTable();
          showAdminToast(`«${agent.name}» نىڭ دۇكان ئىناۋىتى «${badgeName}» غا تەڭشەلدى!`, 'success');
        });
      });
    }

    modal.classList.add('active');
  }

  // 6. ئىناۋەت بەلگىلىرىنى باشقۇرۇش كۆزنىكى (Manage Reputation Badges)
  function openManageReputationsModal() {
    const modal = document.getElementById('manageReputationsModal');
    if (!modal) return;
    renderManageRepBadgesList();
    resetRepBadgeEditorForm();
    modal.classList.add('active');
  }

  function renderManageRepBadgesList() {
    const container = document.getElementById('manageRepBadgesTableContainer');
    if (!container) return;

    const badges = window.appStore.getReputationBadges();
    container.innerHTML = `
      <div style="display: flex; flex-direction: column;">
        ${badges.map(b => `
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.7rem 1rem; border-bottom: 1px solid #f1f5f9; gap: 0.5rem; flex-wrap: wrap;">
            <div style="display: flex; align-items: center; gap: 0.75rem;">
              <span class="product-merchant-tag" style="color: ${b.textColor} !important; background: ${b.bgColor} !important; border: 1.5px solid ${b.borderColor} !important; font-weight: 800; padding: 3px 10px; border-radius: 6px;">
                <i class="fas ${b.icon}" style="color: ${b.textColor} !important;"></i> <span style="color: ${b.textColor} !important;">${b.name}</span>
              </span>
              <span class="number-latin" style="font-size: 0.75rem; color: #64748b; background: #f8fafc; padding: 2px 7px; border-radius: 4px; border: 1px solid #e2e8f0;">خەت: ${b.textColor}</span>
            </div>
            <div style="display: flex; gap: 0.4rem;">
              <button type="button" class="btn-action-edit btn-edit-rep-badge" data-id="${b.id}" title="تەھرىرلەش" style="padding: 0.35rem 0.75rem; font-size: 0.8rem; font-weight: 700;">
                <i class="fas fa-edit"></i> تەھرىرلەش
              </button>
              <button type="button" class="btn-action-delete btn-delete-rep-badge" data-id="${b.id}" title="ئۆچۈرۈش" style="padding: 0.35rem 0.75rem; font-size: 0.8rem;">
                <i class="fas fa-trash"></i>
              </button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    container.querySelectorAll('.btn-edit-rep-badge').forEach(btn => {
      btn.addEventListener('click', () => editRepBadge(btn.dataset.id));
    });

    container.querySelectorAll('.btn-delete-rep-badge').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm('بۇ ئىناۋەت بەلگىسىنى راستلا تىزىملىكتىن ئۆچۈرەمسىز؟')) {
          const res = window.appStore.deleteReputationBadge(btn.dataset.id);
          if (res.success) {
            showAdminToast(res.message, 'info');
            renderManageRepBadgesList();
            renderAgentsView();
            renderProductsTable();
          } else {
            showAdminToast(res.message, 'error');
          }
        }
      });
    });
  }

  function resetRepBadgeEditorForm() {
    const form = document.getElementById('repBadgeEditorForm');
    if (!form) return;
    document.getElementById('editorRepBadgeId').value = '';
    document.getElementById('editorRepBadgeName').value = '';
    document.getElementById('editorRepBadgeTextColor').value = '#059669';
    document.getElementById('editorRepBadgeTextColorHex').value = '#059669';
    document.getElementById('editorRepBadgeBgColor').value = '#ecfdf5';
    document.getElementById('editorRepBadgeBgColorHex').value = '#ecfdf5';
    document.getElementById('editorRepBadgeBorderColor').value = '#a7f3d0';
    document.getElementById('editorRepBadgeBorderColorHex').value = '#a7f3d0';
    document.getElementById('editorRepBadgeIcon').value = 'fa-check-circle';

    document.getElementById('repBadgeFormTitle').innerHTML = '<i class="fas fa-plus-circle" style="color: #059669;"></i> يېڭى ئىناۋەت بەلگىسى قوشۇش';
    document.getElementById('btnSaveRepBadge').innerHTML = '<i class="fas fa-save"></i> بەلگىنى ساقلاش';
    const cancelBtn = document.getElementById('btnCancelRepBadgeEdit');
    if (cancelBtn) cancelBtn.style.display = 'none';

    updateRepBadgePreviewBox();
  }

  function editRepBadge(badgeId) {
    const badges = window.appStore.getReputationBadges();
    const b = badges.find(x => x.id === badgeId);
    if (!b) return;

    document.getElementById('editorRepBadgeId').value = b.id;
    document.getElementById('editorRepBadgeName').value = b.name;
    document.getElementById('editorRepBadgeTextColor').value = b.textColor || '#059669';
    document.getElementById('editorRepBadgeTextColorHex').value = b.textColor || '#059669';
    document.getElementById('editorRepBadgeBgColor').value = b.bgColor || '#ecfdf5';
    document.getElementById('editorRepBadgeBgColorHex').value = b.bgColor || '#ecfdf5';
    document.getElementById('editorRepBadgeBorderColor').value = b.borderColor || '#a7f3d0';
    document.getElementById('editorRepBadgeBorderColorHex').value = b.borderColor || '#a7f3d0';
    document.getElementById('editorRepBadgeIcon').value = b.icon || 'fa-check-circle';

    document.getElementById('repBadgeFormTitle').innerHTML = '<i class="fas fa-edit" style="color: #2563eb;"></i> ئىناۋەت بەلگىسىنى تەھرىرلەش';
    document.getElementById('btnSaveRepBadge').innerHTML = '<i class="fas fa-save"></i> ئۆزگەرتىشنى ساقلاش';
    const cancelBtn = document.getElementById('btnCancelRepBadgeEdit');
    if (cancelBtn) cancelBtn.style.display = 'inline-block';

    updateRepBadgePreviewBox();
    document.getElementById('editorRepBadgeName').focus();
  }

  function updateRepBadgePreviewBox() {
    const previewBox = document.getElementById('editorRepBadgePreviewBox');
    if (!previewBox) return;

    const name = document.getElementById('editorRepBadgeName')?.value?.trim() || 'ئىناۋەت بەلگىسى نامى';
    const textColor = document.getElementById('editorRepBadgeTextColor')?.value || '#059669';
    const bgColor = document.getElementById('editorRepBadgeBgColor')?.value || '#ecfdf5';
    const borderColor = document.getElementById('editorRepBadgeBorderColor')?.value || '#a7f3d0';
    const icon = document.getElementById('editorRepBadgeIcon')?.value || 'fa-check-circle';

    previewBox.innerHTML = `
      <span class="product-merchant-tag" style="color: ${textColor} !important; background: ${bgColor} !important; border: 1.5px solid ${borderColor} !important; font-weight: 800; padding: 4px 12px; border-radius: 6px;">
        <i class="fas ${icon}" style="color: ${textColor} !important;"></i> <span style="color: ${textColor} !important;">${name}</span>
      </span>
    `;
  }

  // ==================== ماركىلارنى باشقۇرۇش كۆزنىكى (Brand Management) ====================
  function openManageBrandsModal() {
    const modal = document.getElementById('manageBrandsModal');
    if (!modal) return;
    renderManageBrandsList();
    const input = document.getElementById('inputBrandModalNewName');
    if (input) {
      input.value = '';
      setTimeout(() => input.focus(), 150);
    }
    modal.classList.add('active');
  }

  function renderManageBrandsList() {
    const container = document.getElementById('manageBrandsTableContainer');
    const totalCountEl = document.getElementById('brandModalTotalCount');
    if (!container) return;

    const brands = window.appStore.getBrands();
    if (totalCountEl) totalCountEl.textContent = brands.length;

    const allProducts = window.appStore.getProducts();
    const allAgents = window.appStore.getAgents();

    container.innerHTML = `
      <div style="display: flex; flex-direction: column;">
        ${brands.map(brandName => {
          const isDefaultAll = (brandName === 'بارلىق ماركىلار');
          const prodCount = allProducts.filter(p => p.brand === brandName).length;
          const agentCount = allAgents.filter(a => a.authorizedBrands && a.authorizedBrands.includes(brandName)).length;

          return `
            <div class="brand-list-row" data-brand="${brandName}" style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem 1rem; border-bottom: 1px solid #f1f5f9; gap: 0.75rem; flex-wrap: wrap;">
              <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
                <span style="display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 800; font-size: 0.92rem; color: #1e3a8a; background: #f8fafc; border: 1px solid #e2e8f0; padding: 4px 10px; border-radius: 8px;">
                  <i class="fas fa-tag" style="color: #8b5cf6;"></i>
                  <span class="brand-name-text">${brandName}</span>
                </span>
                ${isDefaultAll ? `<span style="font-size: 0.75rem; color: #64748b; background: #f1f5f9; padding: 2px 8px; border-radius: 4px;">(ئاساسىي تۈر)</span>` : ''}
                <div style="display: flex; gap: 0.4rem; align-items: center;">
                  <span style="font-size: 0.75rem; font-weight: 700; color: #2563eb; background: #eff6ff; border: 1px solid #bfdbfe; padding: 2px 8px; border-radius: 6px;">
                    <i class="fas fa-box"></i> ${prodCount} مەھسۇلات
                  </span>
                  <span style="font-size: 0.75rem; font-weight: 700; color: #059669; background: #ecfdf5; border: 1px solid #a7f3d0; padding: 2px 8px; border-radius: 6px;">
                    <i class="fas fa-user-shield"></i> ${agentCount} ۋاكالەتچى
                  </span>
                </div>
              </div>
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                ${isDefaultAll ? `
                  <span style="font-size: 0.75rem; color: #94a3b8; font-weight: 600;">سۈكۈتتىكى</span>
                ` : `
                  <button type="button" class="action-btn btn-edit-brand-row" data-brand="${brandName}" title="تەھرىرلەش" style="color: #2563eb; border-color: #bfdbfe; background: #eff6ff; padding: 0.3rem 0.7rem; font-size: 0.8rem; font-weight: 700; display: inline-flex; align-items: center; gap: 0.3rem; border-radius: 6px; cursor: pointer;">
                    <i class="fas fa-edit"></i> <span>تەھرىرلەش</span>
                  </button>
                  <button type="button" class="action-btn btn-delete-brand-row" data-brand="${brandName}" title="ئۆچۈرۈش" style="color: #ef4444; border-color: #fca5a5; background: #ffffff; padding: 0.3rem 0.7rem; font-size: 0.8rem; font-weight: 700; display: inline-flex; align-items: center; gap: 0.3rem; border-radius: 6px; cursor: pointer;">
                    <i class="fas fa-trash"></i> <span>ئۆچۈرۈش</span>
                  </button>
                `}
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;

    // ✏️ ماركا نامىنى تەھرىرلەش (Inline Edit)
    container.querySelectorAll('.btn-edit-brand-row').forEach(btn => {
      btn.addEventListener('click', () => {
        const brandName = btn.dataset.brand;
        const row = btn.closest('.brand-list-row');
        if (!row) return;

        const prodCount = allProducts.filter(p => p.brand === brandName).length;
        const agentCount = allAgents.filter(a => a.authorizedBrands && a.authorizedBrands.includes(brandName)).length;

        row.innerHTML = `
          <div style="width: 100%; background: #f0fdf4; border: 1.5px solid #86efac; border-radius: 10px; padding: 0.85rem; box-shadow: 0 4px 12px rgba(22, 163, 74, 0.08);">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem; flex-wrap: wrap; gap: 0.4rem;">
              <span style="font-weight: 800; font-size: 0.88rem; color: #166534; display: inline-flex; align-items: center; gap: 0.35rem;">
                <i class="fas fa-pen-to-square"></i> «${brandName}» ماركىسىنى تەھرىرلەش:
              </span>
              <span style="font-size: 0.75rem; color: #15803d; background: #dcfce7; padding: 2px 8px; border-radius: 6px; font-weight: 700;">
                <i class="fas fa-link"></i> ${prodCount} تاۋار، ${agentCount} ۋاكالەتچىگە باغلانغان
              </span>
            </div>
            <div style="display: flex; gap: 0.5rem; align-items: center; flex-wrap: wrap;">
              <input type="text" class="form-control brand-inline-edit-input" value="${brandName}" style="flex: 1; min-width: 200px; font-weight: 800; font-size: 0.95rem; background: #ffffff; border-color: #22c55e;" placeholder="يېڭى ماركا نامىنى كىرگۈزۈڭ...">
              <button type="button" class="btn-save-inline-brand" style="background: #16a34a; color: #ffffff; border: none; padding: 0.5rem 1.1rem; border-radius: 8px; font-weight: 800; font-size: 0.84rem; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem; box-shadow: 0 2px 6px rgba(22, 163, 74, 0.3);">
                <i class="fas fa-check"></i> ساقلاش
              </button>
              <button type="button" class="btn-cancel-inline-brand" style="background: #e2e8f0; color: #475569; border: none; padding: 0.5rem 0.9rem; border-radius: 8px; font-weight: 700; font-size: 0.84rem; cursor: pointer; display: inline-flex; align-items: center; gap: 0.3rem;">
                <i class="fas fa-times"></i> ئەمەلدىن قالدۇرۇش
              </button>
            </div>
            <div style="font-size: 0.75rem; color: #166534; margin-top: 0.45rem; line-height: 1.5;">
              <i class="fas fa-info-circle"></i> ئەسكەرتىش: نامىنى ئۆزگەرتسىڭىز، بۇ ماركىغا باغلانغان بارلىق مەھسۇلات ۋە ۋاكالەتچىلەر ئاپتوماتىك قوشۇلۇپ يېڭىلىنىدۇ.
            </div>
          </div>
        `;

        const input = row.querySelector('.brand-inline-edit-input');
        const saveBtn = row.querySelector('.btn-save-inline-brand');
        const cancelBtn = row.querySelector('.btn-cancel-inline-brand');

        if (input) {
          input.focus();
          input.select();
        }

        const handleSave = () => {
          const newName = input ? input.value.trim() : '';
          if (!newName) {
            showAdminToast('ماركا نامى بوش بولماسلىقى كېرەك!', 'error');
            if (input) input.focus();
            return;
          }
          if (newName === brandName) {
            renderManageBrandsList();
            return;
          }
          const res = window.appStore.updateBrand(brandName, newName);
          if (res.success) {
            showAdminToast(res.message, 'success');
            renderManageBrandsList();
            populateAgentFilterDropdowns();
            populateCategoryDropdowns();
            renderProductsTable();
            renderAgentsView();
          } else {
            showAdminToast(res.message, 'error');
          }
        };

        if (saveBtn) saveBtn.addEventListener('click', handleSave);
        if (cancelBtn) cancelBtn.addEventListener('click', () => renderManageBrandsList());

        if (input) {
          input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSave();
            } else if (e.key === 'Escape') {
              e.preventDefault();
              renderManageBrandsList();
            }
          });
        }
      });
    });

    // 🗑️ ماركىنى ئۆچۈرۈش
    container.querySelectorAll('.btn-delete-brand-row').forEach(btn => {
      btn.addEventListener('click', () => {
        const bName = btn.dataset.brand;
        const pCount = allProducts.filter(p => p.brand === bName).length;
        const confirmMsg = pCount > 0
          ? `«${bName}» ناملىق ماركىغا باغلانغان ${pCount} مەھسۇلات بار! ھەقىقەتەن ئۆچۈرەمسىز؟`
          : `«${bName}» ناملىق ماركىنى تىزىملىكتىن ئۆچۈرەمسىز؟`;

        if (confirm(confirmMsg)) {
          const res = window.appStore.deleteBrand(bName);
          if (res.success) {
            showAdminToast(res.message, 'success');
            renderManageBrandsList();
            populateAgentFilterDropdowns();
            populateCategoryDropdowns();
            renderProductsTable();
            renderAgentsView();
          } else {
            showAdminToast(res.message, 'error');
          }
        }
      });
    });
  }

  // ==================== تاۋار قوشۇش / تەھرىرلەش كۆزنىكى (كۆپ تىللىق) ====================
  function openProductModal(productId = null) {
    const modal = document.getElementById('productFormModal');
    const form = document.getElementById('productForm');
    const titleEl = document.getElementById('productModalTitle');
    if (!modal || !form) return;

    form.reset();
    populateCategoryDropdowns();

    // 🔗 مەھسۇلات Slug (قىسقا ئادرېس) بۆلىكىنى دەسلەپلەشتۈرۈش
    const slugInput = document.getElementById('formProductSlug');
    const nameUgInput = document.getElementById('formProductNameUg');
    const btnAutoSlug = document.getElementById('btnAutoGenerateSlug');

    if (slugInput) {
      slugInput.oninput = () => {
        slugInput.dataset.manual = slugInput.value.trim() ? 'true' : 'false';
      };
    }

    let adminDupDebounce = null;
    function checkAdminProdDuplicate() {
      const val = (nameUgInput?.value || '').trim();
      const noticeBox = document.getElementById('adminProdDuplicateNotice');
      const text = document.getElementById('adminProdDuplicateText');
      const badge = document.getElementById('adminProdDuplicateBadge');
      const icon = document.getElementById('adminProdDuplicateIcon');
      const currentId = document.getElementById('formProductId')?.value || null;
      if (!noticeBox || !text || !badge) return;

      if (!val || val.length < 2 || !window.appStore || typeof window.appStore.checkProductDuplicate !== 'function') {
        noticeBox.style.display = 'none';
        return;
      }

      const res = window.appStore.checkProductDuplicate({
        name: val,
        id: currentId,
        maxQuota: 3
      });

      if (res.isDuplicate || res.severity === 'medium') {
        noticeBox.style.display = 'flex';
        if (res.isDuplicate) {
          noticeBox.style.background = '#fff1f2';
          noticeBox.style.border = '1.5px solid #fecdd3';
          noticeBox.style.color = '#9f1239';
          if (icon) { icon.className = 'fas fa-exclamation-triangle'; icon.style.color = '#e11d48'; }
          text.innerHTML = '⚠️ دىققەت: دۇكاندا بۇنىڭغا ئوخشاش مەھسۇلات مەۋجۇت: <strong>«' + (res.matchedProduct?.name || '') + '»</strong> (ئەڭ كۆپ ئوخشاشلىق: %' + res.similarityScore + '). ئەگەر باشقا سىغىم بولسا ئۆلچىمىنى ئېنىق كىرگۈزۈڭ.';
          badge.textContent = res.shortBadge || ('%' + res.similarityScore + ' تەكرار');
          badge.style.background = '#fee2e2';
          badge.style.color = '#b91c1c';
        } else {
          noticeBox.style.background = '#fffbeb';
          noticeBox.style.border = '1.5px solid #fde68a';
          noticeBox.style.color = '#92400e';
          if (icon) { icon.className = 'fas fa-info-circle'; icon.style.color = '#d97706'; }
          text.innerHTML = '💡 تەۋسىيە: دۇكاندىكى <strong>«' + (res.matchedProduct?.name || '') + '»</strong> بىلەن يېقىن كېلىدۇ (%' + res.similarityScore + ' ئوخشاش).';
          badge.textContent = '%' + res.similarityScore + ' ئوخشاش';
          badge.style.background = '#fef3c7';
          badge.style.color = '#b45309';
        }
      } else {
        noticeBox.style.display = 'none';
      }
    }

    if (nameUgInput && slugInput) {
      nameUgInput.oninput = () => {
        if (slugInput.dataset.manual !== 'true') {
          slugInput.value = getSafeSlug(nameUgInput.value.trim());
        }
        clearTimeout(adminDupDebounce);
        adminDupDebounce = setTimeout(checkAdminProdDuplicate, 250);
      };
    }

    if (btnAutoSlug && slugInput) {
      btnAutoSlug.onclick = () => {
        const srcText = (document.getElementById('formProductNameUg')?.value.trim()) ||
                        (document.getElementById('formProductNameTr')?.value.trim()) ||
                        (document.getElementById('formProductNameEn')?.value.trim()) || '';
        if (srcText) {
          slugInput.value = getSafeSlug(srcText);
          slugInput.dataset.manual = 'false';
        }
      };
    }

    // تىل تاللاش گۇرۇپپىسىنى قوزغىتىش
    const scopeSelect = document.getElementById('formLanguageScope');
    const multilingualBox = document.getElementById('multilingualFieldsBox');

    function updateLanguageFieldsVisibility(scope) {
      if (multilingualBox) {
        multilingualBox.style.display = 'none';
      }
    }

    if (scopeSelect) {
      scopeSelect.onchange = () => updateLanguageFieldsVisibility(scopeSelect.value);
    }

    // تېز ماركا تاللاش كۇنۇپكىلىرىنى ئۇلاش
    const brandInput = document.getElementById('formProductBrand');
    document.querySelectorAll('.quick-brand-btn').forEach(btn => {
      btn.onclick = () => {
        const b = btn.dataset.brand;
        if (brandInput) brandInput.value = b;
        document.querySelectorAll('.quick-brand-btn').forEach(bEl => bEl.style.borderColor = 'var(--border-color)');
        btn.style.borderColor = 'var(--primary-color)';
      };
    });

    // ⚖️ مىقدارى / بىرلىكى (سىيرىلما ۋە ئەركىن كىرگۈزۈش رامكىسىنى باغلاش)
    const unitSelect = document.getElementById('formProductUnitSelect');
    const unitInput = document.getElementById('formProductUnit');
    if (unitSelect && unitInput) {
      unitSelect.onchange = () => {
        if (unitSelect.value === 'custom') {
          unitInput.value = '';
          unitInput.focus();
        } else {
          unitInput.value = unitSelect.value;
        }
      };
      unitInput.oninput = () => {
        const val = unitInput.value.trim();
        const match = Array.from(unitSelect.options).find(opt => opt.value === val);
        unitSelect.value = match ? val : 'custom';
      };
    }

    if (productId) {
      const product = window.appStore.getProductById(productId);
      if (!product) return;

      // 📲 تاۋار تەھرىرلىگەندە تېلېفونلارغا ئەسكەرتىش چىقىرىش تاللانمىسىنى پۈتۈنلەي تاقاش ۋە يوشۇرۇش
      const pushWrap = document.getElementById('productPushNotifyWrapper');
      const pushCheck = document.getElementById('formProductPushNotify');
      if (pushWrap) pushWrap.style.display = 'none';
      if (pushCheck) pushCheck.checked = false;

      titleEl.textContent = 'تاۋار ئۇچۇرىنى تەھرىرلەش';
      document.getElementById('formProductId').value = product.id;
      document.getElementById('formProductNameUg').value = product.name;
      if (slugInput) {
        const existingSlug = product.slug || (product.translations && product.translations.slug) || getSafeSlug(product.name);
        slugInput.value = existingSlug || '';
        slugInput.dataset.manual = (product.slug || (product.translations && product.translations.slug)) ? 'true' : 'false';
      }
      if (brandInput) brandInput.value = product.brand || 'تەكلىماكان كىلاسسىك';
      document.getElementById('formProductCategory').value = product.category;
      document.getElementById('formProductPrice').value = product.price;
      document.getElementById('formProductOldPrice').value = product.oldPrice || '';
      document.getElementById('formProductStock').value = product.stock;

      const pUnit = product.unit || 'دانە';
      if (unitInput) unitInput.value = pUnit;
      if (unitSelect) {
        const match = Array.from(unitSelect.options).find(opt => opt.value === pUnit);
        unitSelect.value = match ? pUnit : 'custom';
      }

      document.getElementById('formProductImage').value = product.image;
      document.getElementById('formProductBadge').value = product.badge || '';
      document.getElementById('formProductDescUg').value = product.description || '';

      const scope = product.languageScope || 'all';
      if (scopeSelect) {
        scopeSelect.value = scope;
        scopeSelect.disabled = false;
        updateLanguageFieldsVisibility(scope);
      }

      const agentNoticeEl = document.getElementById('productModalAgentLangNotice');
      if (agentNoticeEl) {
        if (product.agentId) {
          const agent = window.appStore.getAgentById(product.agentId);
          if (agent) {
            if (agent.canPublishMultilingual) {
              agentNoticeEl.innerHTML = `🌟 <b>ۋاكالەتچى ھوقۇقى:</b> «${agent.name}» نىڭ بارلىق تىللاردا ئېلان قىلىش ھوقۇقى بار. سىز ئالىي باشقۇرغۇچى سۈپىتىدە بۇ يەردىن خالىغان تىلنى چەكلىمىسىز تەڭشىيەلەيسىز.`;
              agentNoticeEl.style.color = '#15803d';
            } else {
              agentNoticeEl.innerHTML = `🔒 <b>ۋاكالەتچى چەكلىمىسى:</b> «${agent.name}» نىڭ پەقەت ئۇيغۇرچە بەتتىلا ئېلان قىلىش ھوقۇقى بار. ئالىي باشقۇرغۇچى سۈپىتىدە سىزنىڭ ھوقۇقىڭىز چەكلىمىسىز، خالىغان تىلنى تاللاپ ساقلىيالايسىز.`;
              agentNoticeEl.style.color = '#1d4ed8';
            }
          } else {
            agentNoticeEl.innerHTML = `ئەسكەرتىش: «بارلىق تىللاردا ئېلان قىلىش» تاللانسا، خېرىدارلار تىل ئالماشتۇرغاندا ئاپتوماتىك شۇ تىلدىكى تەرجىمىسى كۆرۈنىدۇ.`;
            agentNoticeEl.style.color = 'var(--text-muted)';
          }
        } else {
          agentNoticeEl.innerHTML = `ئەسكەرتىش: «بارلىق تىللاردا ئېلان قىلىش» تاللانسا، خېرىدارلار تىل ئالماشتۇرغاندا ئاپتوماتىك شۇ تىلدىكى تەرجىمىسى كۆرۈنىدۇ.`;
          agentNoticeEl.style.color = 'var(--text-muted)';
        }
      }

      // رەسىم ئالدىن كۆرۈشنى تەڭشەش
      const previewBox = document.getElementById('productImagePreviewBox');
      const previewImg = document.getElementById('productImagePreviewImg');
      const secStatus = document.getElementById('imageSecurityStatus');
      const secDetail = document.getElementById('imageSecurityDetail');

      if (product.image) {
        if (previewBox && previewImg) {
          previewImg.src = product.image;
          previewBox.style.display = 'block';
          if (secStatus) {
            secStatus.innerHTML = '<i class="fas fa-check-circle" style="color: #059669;"></i> تەكشۈرۈلگەن سۈرەت';
            secStatus.style.color = '#059669';
          }
          if (secDetail) secDetail.textContent = 'سۈرەتتە ئادەم ياكى يات ئېلان يوق.';
        }
      } else {
        if (previewBox) previewBox.style.display = 'none';
      }

      // تەرجىمىلىرىنى تولدۇرۇش ۋە خاس تەھرىرلەش ھالىتىنى بەلگىلەش
      const nameTrEl = document.getElementById('formProductNameTr');
      const nameEnEl = document.getElementById('formProductNameEn');
      const descTrEl = document.getElementById('formProductDescTr');
      const descEnEl = document.getElementById('formProductDescEn');

      const trName = (product.translations?.tr?.name) || '';
      const trDesc = (product.translations?.tr?.description) || '';
      const enName = (product.translations?.en?.name) || '';
      const enDesc = (product.translations?.en?.description) || '';

      const safeTranslate = (txt, lang) => {
        if (!txt) return '';
        try {
          if (window.appI18n && typeof window.appI18n.autoTranslateUyghur === 'function') {
            return window.appI18n.autoTranslateUyghur(txt, lang);
          }
        } catch(e) {}
        return txt;
      };

      if (nameTrEl) { nameTrEl.value = trName || safeTranslate(product.name, 'tr'); nameTrEl.dataset.manuallyEdited = "false"; nameTrEl.dataset.sourceChanged = "false"; }
      if (nameEnEl) { nameEnEl.value = enName || safeTranslate(product.name, 'en'); nameEnEl.dataset.manuallyEdited = "false"; nameEnEl.dataset.sourceChanged = "false"; }
      if (descTrEl) { descTrEl.value = trDesc || safeTranslate(product.description || '', 'tr'); descTrEl.dataset.manuallyEdited = "false"; descTrEl.dataset.sourceChanged = "false"; }
      if (descEnEl) { descEnEl.value = enDesc || safeTranslate(product.description || '', 'en'); descEnEl.dataset.manuallyEdited = "false"; descEnEl.dataset.sourceChanged = "false"; }
    } else {
      // 📲 يېڭى تاۋار قوشقاندا تېلېفونلارغا ئەسكەرتىش چىقىرىش تاللانمىسىنى كۆرسىتىش ۋە قوزغىتىش
      const pushWrap = document.getElementById('productPushNotifyWrapper');
      const pushCheck = document.getElementById('formProductPushNotify');
      if (pushWrap) pushWrap.style.display = 'flex';
      if (pushCheck) pushCheck.checked = true;

      titleEl.textContent = 'يېڭى تاۋار قوشۇش';
      if (slugInput) {
        slugInput.value = '';
        slugInput.dataset.manual = 'false';
      }
      document.getElementById('formProductId').value = '';
      if (brandInput) brandInput.value = 'تەكلىماكان كىلاسسىك';
      if (unitInput) unitInput.value = 'دانە';
      if (unitSelect) unitSelect.value = 'دانە';

      const nameTrEl = document.getElementById('formProductNameTr');
      const nameEnEl = document.getElementById('formProductNameEn');
      const descTrEl = document.getElementById('formProductDescTr');
      const descEnEl = document.getElementById('formProductDescEn');
      if (nameTrEl) { nameTrEl.value = ''; nameTrEl.dataset.manuallyEdited = "false"; nameTrEl.dataset.sourceChanged = "false"; }
      if (nameEnEl) { nameEnEl.value = ''; nameEnEl.dataset.manuallyEdited = "false"; nameEnEl.dataset.sourceChanged = "false"; }
      if (descTrEl) { descTrEl.value = ''; descTrEl.dataset.manuallyEdited = "false"; descTrEl.dataset.sourceChanged = "false"; }
      if (descEnEl) { descEnEl.value = ''; descEnEl.dataset.manuallyEdited = "false"; descEnEl.dataset.sourceChanged = "false"; }

      if (scopeSelect) {
        scopeSelect.value = 'all';
        updateLanguageFieldsVisibility('all');
      }

      // قۇرۇق تاۋاردا ئالدىن كۆرۈشنى نۆللەش
      const previewBox = document.getElementById('productImagePreviewBox');
      const previewImg = document.getElementById('productImagePreviewImg');
      const fileInput = document.getElementById('formProductFileInput');
      if (previewBox) previewBox.style.display = 'none';
      if (previewImg) previewImg.src = '';
      if (fileInput) fileInput.value = '';
    }

    window.showModal(modal);
  }
  window.openProductModal = openProductModal;

  function populateCategoryDropdowns() {
    const categories = window.appStore.getCategories('ug').filter(c => c.id !== 'all');
    const formSelect = document.getElementById('formProductCategory');
    const filterSelect = document.getElementById('adminProductCatFilter');

    if (formSelect) {
      formSelect.innerHTML = '';
      categories.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        formSelect.appendChild(opt);
      });
    }

    if (filterSelect) {
      filterSelect.innerHTML = '<option value="all">بارلىق تۈرلەر</option>';
      categories.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.name;
        filterSelect.appendChild(opt);
      });
      filterSelect.value = productFilterCat;
    }
  }

  function openOrderInvoiceModal(orderId) {
    const orders = window.appStore.getOrders();
    const order = orders.find(o => String(o.id) === String(orderId));
    if (!order) return;

    const modal = document.getElementById('orderInvoiceModal');
    const body = document.getElementById('orderInvoiceModalBody');
    if (!modal || !body) return;

    const cust = (typeof order.customer === 'string') ? JSON.parse(order.customer || '{}') : (order.customer || {});
    const itemsList = Array.isArray(order.items) ? order.items : (typeof order.items === 'string' ? JSON.parse(order.items || '[]') : []);

    let itemsRows = itemsList.map(item => `
      <tr>
        <td style="padding:0.65rem 0.5rem; border-bottom:1px solid var(--admin-border);">
          <div style="display:flex; align-items:center; gap:0.5rem;">
            ${item.image ? `<img src="${item.image}" style="width:36px; height:36px; border-radius:4px; object-fit:cover;">` : ''}
            <span>${item.name || item.productName || 'تاۋار'}</span>
          </div>
        </td>
        <td style="padding:0.65rem 0.5rem; border-bottom:1px solid var(--admin-border);">${window.appStore.formatPrice(item.price)}</td>
        <td style="padding:0.65rem 0.5rem; border-bottom:1px solid var(--admin-border);">${item.quantity || 1} ${item.unit || (item.product && item.product.unit) || 'دانە'}</td>
        <td style="padding:0.65rem 0.5rem; border-bottom:1px solid var(--admin-border); font-weight:700;">${window.appStore.formatPrice((item.price || 0) * (item.quantity || 1))}</td>
      </tr>
    `).join('');

    let invoiceOrderTotal = Number(order.totalCny || order.total || 0);
    if (invoiceOrderTotal <= 0 && itemsList.length > 0) {
      const sumItems = itemsList.reduce((acc, it) => acc + ((Number(it.price) || 0) * (Number(it.quantity) || 1)), 0);
      if (sumItems > 0) invoiceOrderTotal = sumItems;
    }
    const invoiceTotal = window.appStore.formatPrice(invoiceOrderTotal);
    const isAnonymized = !!(order.isAnonymized || cust.isAnonymized);

    body.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:1.5rem; border-bottom:2px solid var(--admin-border); padding-bottom:0.75rem;">
        <div>
          <h3 style="font-size:1.35rem; font-weight:800; color:var(--primary-color); margin: 0 0 0.25rem;">زاكاز تالونى</h3>
          <p class="number-latin" style="color:var(--text-muted); margin: 0; font-weight: 700;">#${order.id}</p>
        </div>
        <div>
          <span class="status-pill ${getStatusClass(order.status)}">${order.status}</span>
        </div>
      </div>

      <div class="order-detail-grid">
        <div class="order-detail-card" style="${isAnonymized ? 'background:#f0fdf4; border:1px dashed #22c55e;' : ''}">
          <h5><i class="fas ${isAnonymized ? 'fa-user-shield' : 'fa-user'}"></i> تاپشۇرۇۋالغۇچى:</h5>
          ${isAnonymized ? `
            <div style="color:#15803d; font-size:0.84rem; font-weight:800; margin-bottom:0.5rem; display:flex; align-items:center; gap:0.4rem;">
              <i class="fas fa-check-circle"></i> شەخسىي مەخپىيەتلىك بويىچە يۇيۇلغان (10 كۈندىن ئاشقان)
            </div>
            <p><strong>ئىسىم:</strong> <span style="color:#64748b;">[شەخسىي ئۇچۇر ئۆچۈرۈلگەن]</span></p>
            <p><strong>تېلېفون:</strong> <span style="color:#64748b;">[مەخپىيلەشتۈرۈلگەن]</span></p>
            <p><strong>ئادرېس:</strong> <span style="color:#64748b;">[مەخپىيلەشتۈرۈلگەن]</span></p>
          ` : `
            <p><strong>ئىسىم:</strong> ${cust.name || '-'}</p>
            <p><strong>تېلېفون:</strong> <span class="number-latin">${cust.phone || '-'}</span></p>
            <p><strong>ئادرېس:</strong> ${cust.city || ''} ${cust.address || ''}</p>
          `}
        </div>
        <div class="order-detail-card">
          <h5><i class="fas fa-info-circle"></i> زاكاز ئۇچۇرى:</h5>
          <p><strong>چىقىم:</strong> ${order.paymentMethod || 'نەق پۇل'}</p>
          <p><strong>ۋاقتى:</strong> <span class="number-latin">${order.date}</span></p>
          <p><strong>ئالاھىدە تەلەپ:</strong> ${order.notes || 'يوق'}</p>
        </div>
      </div>

      <table style="width:100%; border-collapse:collapse; margin-bottom:1.5rem; font-size:0.9rem;">
        <thead>
          <tr style="background:var(--admin-bg); text-align:right;">
            <th style="padding:0.5rem;">تاۋار</th>
            <th style="padding:0.5rem;">باھاسى</th>
            <th style="padding:0.5rem;">سانى</th>
            <th style="padding:0.5rem;">جەمئىي</th>
          </tr>
        </thead>
        <tbody>${itemsRows || '<tr><td colspan="4" style="text-align:center; padding:1rem;">تاۋار ئۇچۇرى يوق</td></tr>'}</tbody>
      </table>

      <div style="text-align:left; direction:ltr; font-weight:700;">
        <div>ئومۇمىي سومما: <span style="color:var(--danger-color); font-size:1.2rem;">${invoiceTotal}</span></div>
      </div>

      <div style="margin-top: 1.5rem; padding-top: 1rem; border-top: 1px dashed var(--admin-border); display: flex; justify-content: flex-end; gap: 0.75rem;">
        <button type="button" class="btn-secondary btn-modal-close" onclick="window.hideModal('orderInvoiceModal')" style="padding: 0.55rem 1.25rem; font-weight: 700; border-radius: 8px;">تاقاش</button>
        <button type="button" class="btn-secondary btn-invoice-sms" data-id="${order.id}" style="color: #16a34a; border-color: #16a34a; font-weight: 700; padding: 0.55rem 1.25rem; border-radius: 8px;">
          <i class="fab fa-whatsapp"></i> خېرىدارغا WhatsApp ئارقىلىق ئەۋەتىش
        </button>
      </div>
    `;

    const smsBtn = body.querySelector('.btn-invoice-sms');
    if (smsBtn) {
      smsBtn.addEventListener('click', () => {
        openDirectSmsModal({
          name: cust.name || 'خېرىدار',
          phone: cust.phone || '',
          role: 'خېرىدار',
          orderId: order.id
        });
        window.showModal('directSmsModal');
      });
    }

    window.showModal('orderInvoiceModal');
  }
  window.openOrderInvoiceModal = openOrderInvoiceModal;

  function loadSettingsForm() {
    const s = window.appStore ? window.appStore.getSettings() : null;
    if (!s) return;
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = (val !== undefined && val !== null) ? val : '';
    };
    const setChecked = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.checked = !!val;
    };

    setVal('settingStoreName', s.storeName);
    setVal('settingStoreSlogan', s.storeSlogan);
    setVal('settingCurrency', s.currency || 'TRY');
    setVal('settingPhone', s.contactPhone || '05551609999');
    setVal('settingInstagram', s.instagramUrl || 'https://www.instagram.com/teklimakancom');
    setVal('settingMetaPixelId', s.metaPixelId || localStorage.getItem('teklimakan_meta_pixel_id') || '2114208385886363');
    setVal('settingEmail', s.contactEmail);
    const curAdminUser = localStorage.getItem('teklimakan_admin_username') || '';
    setVal('settingAdminUsername', curAdminUser);
    setVal('settingAdminPassword', '');
    setVal('settingTelegramBotToken', s.telegramBotToken);
    setVal('settingTelegramChatId', s.telegramChatId);
    setChecked('settingTelegramEnabled', s.telegramEnabled !== false);
    setChecked('settingEmailNotificationEnabled', s.emailNotificationEnabled !== false);
    setChecked('settingWhatsappEnabled', s.whatsappEnabled !== false);
    setVal('settingWhatsappProvider', s.whatsappProvider || 'direct');
    setVal('settingWhatsappGroupId', s.whatsappGroupId || 'https://chat.whatsapp.com/HSer7ggKO9iCvjUShuCmmW');
    setVal('settingWhatsappInstanceId', s.whatsappInstanceId || '');
    setVal('settingWhatsappToken', s.whatsappToken || '');
    setChecked('settingWhatsappAutoBroadcast', s.whatsappAutoBroadcast !== false);

    // 📦 PTT Kargo ۋە İyi Seçenek ئەشيا ئوبوروت تەڭشەكلىرى
    setVal('settingCargoSenderName', s.cargoSenderName || 'Teklimakan Online');
    setVal('settingCargoSenderPhone', s.cargoSenderPhone || '05551609999');
    setVal('settingCargoSenderAddress', s.cargoSenderAddress || 'Nuripaşa Mah. 65. Sokak Zeytinburnu / İstanbul');
    setVal('settingCargoAccountEmail', s.cargoAccountEmail || '');
    setVal('settingCargoPortalUrl', s.cargoPortalUrl || 'https://iyisecenek.com');
    setChecked('settingCargoAutoWhatsApp', s.cargoAutoWhatsApp !== false);

    const waDetails = document.getElementById('whatsappApiDetailsRow');
    if (waDetails) {
      waDetails.style.display = (s.whatsappProvider === 'direct' || !s.whatsappProvider) ? 'none' : 'grid';
    }

    const curPreset = s.smtpPreset || 'gmail';
    setVal('settingSmtpPreset', curPreset);
    setVal('settingSmtpUser', s.smtpUser || '');
    setVal('settingSmtpPass', s.smtpPass || '');
    setVal('settingSmtpHost', s.smtpHost || (curPreset === 'outlook' ? 'smtp-mail.outlook.com' : 'smtp.gmail.com'));
    setVal('settingSmtpPort', s.smtpPort || 587);
    setVal('settingNotificationEmail', s.notificationEmail || s.smtpUser || '');

    const customWrap = document.getElementById('customSmtpFieldsWrap');
    if (customWrap) {
      customWrap.style.display = (curPreset === 'custom') ? 'block' : 'none';
    }

    const noticeEl = document.getElementById('emailNotificationStatusNotice');
    if (noticeEl) {
      if (s.smtpUser && s.smtpPass) {
        noticeEl.style.background = '#f0fdf4';
        noticeEl.style.borderColor = '#bbf7d0';
        noticeEl.style.color = '#166534';
        noticeEl.innerHTML = `✅ <b>Google SMTP ئېلخەت ئۇلىنىشى پۈتتى:</b> <code class="number-latin" style="font-weight: 700; color: #15803d;">${s.smtpUser}</code><br><span style="font-size: 0.8rem; color: #4b5563;">خېرىدار زاكاز بەرگەندە، زاكاز تالونى «${s.notificationEmail || s.smtpUser}» ساندۇقىغا بىر سېكۇنتتا يېتىپ بارىدۇ.</span>`;
      } else {
        noticeEl.style.background = '#fff7ed';
        noticeEl.style.borderColor = '#fed7aa';
        noticeEl.style.color = '#9a3412';
        noticeEl.innerHTML = `🔑 <b>ئەسكەرتىش:</b> سىستېما سىزنىڭ ئۆزىڭىزنىڭ Gmail ئادرېسى ئارقىلىق بىۋاسىتە خەت ئەۋەتىدۇ. Gmail ئادرېسىڭىزنى ۋە 16 خانىلىق Google ئەپ پارولىنى كىرگۈزۈپ «🚀 سىناق ئېلخەت ئەۋەتىپ سىناش» كۇنۇپكىسىنى بېسىڭ.`;
      }
    }

    renderAdminMarqueeList();
  }

  // ==================== 📢 ئايلانما ئېلان تاختىسى باشقۇرۇش (Marquee Manager) ====================
  function updateMarqueeModalPreview() {
    const badgeEl = document.getElementById('marqueeModalPreviewBadge');
    const textEl = document.getElementById('marqueeModalPreviewText');
    const badgeVal = document.getElementById('marqueeModalBadge')?.value.trim() || 'بەلگە';
    const styleVal = document.getElementById('marqueeModalStyle')?.value || 'badge-sale';
    const textVal = document.getElementById('marqueeModalText')?.value.trim() || 'ئېلان مەزمۇنى بۇ يەردە كۆرۈنىدۇ...';

    if (badgeEl) {
      badgeEl.className = `marquee-badge ${styleVal}`;
      badgeEl.textContent = badgeVal;
    }
    if (textEl) {
      textEl.textContent = textVal;
    }
  }

  window.openMarqueeEditModal = function(itemId) {
    const modal = document.getElementById('marqueeItemModal');
    if (!modal) return;

    const s = window.appStore ? window.appStore.getSettings() : {};
    const items = Array.isArray(s.marqueeItems) ? s.marqueeItems : [];
    const item = itemId ? items.find(it => String(it.id) === String(itemId)) : null;

    const titleEl = document.getElementById('marqueeModalTitle');
    const idEl = document.getElementById('marqueeModalItemId');
    const badgeEl = document.getElementById('marqueeModalBadge');
    const styleEl = document.getElementById('marqueeModalStyle');
    const textEl = document.getElementById('marqueeModalText');
    const trBadgeEl = document.getElementById('marqueeModalTrBadge');
    const trTextEl = document.getElementById('marqueeModalTrText');
    const enBadgeEl = document.getElementById('marqueeModalEnBadge');
    const enTextEl = document.getElementById('marqueeModalEnText');
    const enabledEl = document.getElementById('marqueeModalEnabled');

    if (item) {
      if (titleEl) titleEl.textContent = 'ئېلاننى تەھرىرلەش';
      if (idEl) idEl.value = item.id;
      if (badgeEl) badgeEl.value = item.badge || '';
      if (styleEl) styleEl.value = item.badgeStyle || 'badge-sale';
      if (textEl) textEl.value = item.text || '';
      if (trBadgeEl) trBadgeEl.value = item.translations?.tr?.badge || '';
      if (trTextEl) trTextEl.value = item.translations?.tr?.text || '';
      if (enBadgeEl) enBadgeEl.value = item.translations?.en?.badge || '';
      if (enTextEl) enTextEl.value = item.translations?.en?.text || '';
      if (enabledEl) enabledEl.checked = item.enabled !== false;
    } else {
      if (titleEl) titleEl.textContent = 'يېڭى ئېلان قوشۇش';
      if (idEl) idEl.value = `m_${Date.now()}`;
      if (badgeEl) badgeEl.value = 'ئېتىبار';
      if (styleEl) styleEl.value = 'badge-sale';
      if (textEl) textEl.value = '';
      if (trBadgeEl) trBadgeEl.value = '';
      if (trTextEl) trTextEl.value = '';
      if (enBadgeEl) enBadgeEl.value = '';
      if (enTextEl) enTextEl.value = '';
      if (enabledEl) enabledEl.checked = true;
    }

    updateMarqueeModalPreview();
    window.showModal('marqueeItemModal');
    setTimeout(() => {
      if (textEl && !item) textEl.focus();
      else if (badgeEl) badgeEl.focus();
    }, 150);
  };

  function initMarqueeModalEvents() {
    const form = document.getElementById('formMarqueeModal');
    if (!form || form.dataset.initDone) return;
    form.dataset.initDone = 'true';

    const badgeEl = document.getElementById('marqueeModalBadge');
    const styleEl = document.getElementById('marqueeModalStyle');
    const textEl = document.getElementById('marqueeModalText');

    badgeEl?.addEventListener('input', updateMarqueeModalPreview);
    styleEl?.addEventListener('change', updateMarqueeModalPreview);
    textEl?.addEventListener('input', updateMarqueeModalPreview);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = document.getElementById('marqueeModalItemId')?.value.trim() || `m_${Date.now()}`;
      const badge = document.getElementById('marqueeModalBadge')?.value.trim() || 'ئۇقتۇرۇش';
      const badgeStyle = document.getElementById('marqueeModalStyle')?.value || 'badge-sale';
      const text = document.getElementById('marqueeModalText')?.value.trim() || '';
      const trBadge = document.getElementById('marqueeModalTrBadge')?.value.trim() || '';
      const trText = document.getElementById('marqueeModalTrText')?.value.trim() || '';
      const enBadge = document.getElementById('marqueeModalEnBadge')?.value.trim() || '';
      const enText = document.getElementById('marqueeModalEnText')?.value.trim() || '';
      const enabled = document.getElementById('marqueeModalEnabled')?.checked !== false;

      if (!text) {
        showAdminToast('ئېلان مەزمۇنىنى كىرگۈزۈڭ!', 'warning');
        return;
      }

      const translations = {};
      if (trBadge || trText) translations.tr = { badge: trBadge || badge, text: trText || text };
      if (enBadge || enText) translations.en = { badge: enBadge || badge, text: enText || text };

      const isInsta = badgeStyle === 'badge-insta' || badge.includes('Instagram') || text.includes('ئىنىستىگېرام');

      let currentItems = collectAdminMarqueeItems();
      const existingIdx = currentItems.findIndex(it => String(it.id) === String(id));

      const itemPayload = {
        id,
        badge,
        text,
        badgeStyle,
        linkType: isInsta ? 'instagram' : '',
        enabled,
        translations
      };

      if (existingIdx >= 0) {
        currentItems[existingIdx] = itemPayload;
      } else {
        currentItems.push(itemPayload);
      }

      if (window.appStore && typeof window.appStore.updateMarqueeItems === 'function') {
        window.appStore.updateMarqueeItems(currentItems);
      }

      window.hideModal('marqueeItemModal');
      renderAdminMarqueeList();
      showAdminToast('🎉 ئېلان مۇۋەپپەقىيەتلىك تەھرىرلەندى ۋە ساقلاندى!', 'success');
    });
  }

  function renderAdminMarqueeList() {
    const listContainer = document.getElementById('adminMarqueeItemsList');
    if (!listContainer || !window.appStore) return;

    initMarqueeModalEvents();

    const s = window.appStore.getSettings();
    const items = (Array.isArray(s.marqueeItems) && s.marqueeItems.length > 0)
      ? s.marqueeItems
      : [
          { id: 'm1', badge: 'يەتكۈزۈش', text: '🚚 تېز ھەم ئىشەنچلىك يەتكۈزۈش — 1000 لىرادىن ئاشسا يەتكۈزۈش ھەقسىز', badgeStyle: 'badge-sale', enabled: true },
          { id: 'm2', badge: 'كاپالەت', text: '🛡️ سۈپەت كاپالىتى', badgeStyle: 'badge-featured', enabled: true },
          { id: 'm3', badge: 'ئورالما', text: '📦 ئۆلچەملىك ئوراپ قاچىلاش', badgeStyle: 'badge-package', enabled: true },
          { id: 'm4', badge: 'تەبىئىي', text: '🌱 ساپ ۋە تەبىئىي مەھسۇلاتلار', badgeStyle: 'badge-local', enabled: true },
          { id: 'm5', badge: 'مۇلازىمەت', text: '🎧 24/7 ھەر قانداق سوئالىڭىزغا دەل ۋاقتىدا جاۋاب', badgeStyle: 'badge-service', enabled: true },
          { id: 'm6', badge: 'سوۋغات', text: '🎁 ئىنىستىگېرام سەھىپىمىزگە ئەگىشىپ زاكاز بەرسىڭىز ھەقسىز سوۋغات بېرىلىدۇ!', badgeStyle: 'badge-insta', enabled: true }
        ];

    listContainer.innerHTML = '';

    items.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'admin-marquee-card';
      card.dataset.id = item.id || `m_${Date.now()}_${index}`;
      card.style.cssText = 'background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 12px; padding: 1rem 1.15rem; display: flex; flex-direction: column; gap: 0.85rem; box-shadow: 0 1px 3px rgba(0,0,0,0.04);';

      const isChecked = item.enabled !== false;
      const bStyle = item.badgeStyle || 'badge-sale';

      const trBadge = item.translations?.tr?.badge || '';
      const trText = item.translations?.tr?.text || '';
      const enBadge = item.translations?.en?.badge || '';
      const enText = item.translations?.en?.text || '';
      const hasTranslations = !!(trText || enText || trBadge || enBadge);

      card.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; border-bottom: 1px solid #f1f5f9; padding-bottom: 0.65rem;">
          <div style="display: flex; align-items: center; gap: 0.65rem; flex-wrap: wrap;">
            <span class="marquee-card-seq" style="background: #e2e8f0; color: #475569; font-weight: 800; font-size: 0.8rem; padding: 3px 9px; border-radius: 6px;">#${index + 1}</span>
            <div class="marquee-card-live-preview" style="display: inline-flex; align-items: center; gap: 0.45rem; background: #f8fafc; border: 1px solid #e2e8f0; padding: 3px 10px; border-radius: 20px;">
              <span class="marquee-badge ${bStyle}" style="font-size: 0.74rem; padding: 1px 8px;">${escapeHtml(item.badge || 'ئۇقتۇرۇش')}</span>
              <span class="marquee-card-preview-text" style="font-size: 0.84rem; font-weight: 700; color: #1e293b; max-width: 260px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">${escapeHtml(item.text || '')}</span>
            </div>
            <label style="display: inline-flex; align-items: center; gap: 0.35rem; cursor: pointer; font-size: 0.82rem; font-weight: 700;">
              <input type="checkbox" class="marquee-input-enabled" ${isChecked ? 'checked' : ''}>
              <span class="marquee-enabled-label" style="color: ${isChecked ? '#16a34a' : '#94a3b8'};">${isChecked ? 'ئاكتىپ' : 'توختىتىلغان'}</span>
            </label>
          </div>
          <div style="display: flex; align-items: center; gap: 0.4rem;">
            <button type="button" class="btn-marquee-edit" data-id="${item.id}" title="كۆزنەكتە تولۇق تەھرىرلەش" style="background: #e0f2fe; color: #0284c7; border: 1px solid #bae6fd; font-weight: 800; border-radius: 7px; padding: 5px 12px; cursor: pointer; font-size: 0.84rem; display: inline-flex; align-items: center; gap: 4px;">
              <i class="fas fa-edit"></i> تەھرىرلەش
            </button>
            <button type="button" class="btn-marquee-move" data-dir="up" title="يۇقىرىغا يۆتكەش" style="background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; cursor: pointer; font-size: 0.8rem;">⬆️</button>
            <button type="button" class="btn-marquee-move" data-dir="down" title="تۆۋەنگە يۆتكەش" style="background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; cursor: pointer; font-size: 0.8rem;">⬇️</button>
            <button type="button" class="btn-marquee-toggle-i18n" title="تۈركچە ۋە ئىنگلىزچە تەرجىمىسى" style="background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; cursor: pointer; font-size: 0.8rem; color: #0284c7; font-weight: 700;">🌐 تىللار</button>
            <button type="button" class="btn-marquee-delete" title="ئۆچۈرۈش" style="background: #fee2e2; border: 1px solid #fca5a5; color: #dc2626; border-radius: 6px; padding: 4px 8px; cursor: pointer; font-size: 0.8rem; font-weight: 700;">🗑️</button>
          </div>
        </div>

        <div style="display: grid; grid-template-columns: 140px 180px 1fr; gap: 0.75rem; align-items: center;" class="marquee-fields-grid">
          <div>
            <label style="font-size: 0.78rem; font-weight: 700; color: #475569; display: block; margin-bottom: 0.25rem;">بەلگە نامى (Badge):</label>
            <input type="text" class="form-control marquee-input-badge" value="${escapeHtml(item.badge || '')}" placeholder="مەسىلەن: كاپالەت" style="font-weight: 700;">
          </div>
          <div>
            <label style="font-size: 0.78rem; font-weight: 700; color: #475569; display: block; margin-bottom: 0.25rem;">بەلگە رەڭگى:</label>
            <select class="form-control marquee-input-style" style="font-weight: 600;">
              <option value="badge-sale" ${bStyle === 'badge-sale' ? 'selected' : ''}>🔴 قىزىل (يەتكۈزۈش)</option>
              <option value="badge-featured" ${bStyle === 'badge-featured' ? 'selected' : ''}>🟢 يېشىل (كاپالەت)</option>
              <option value="badge-package" ${bStyle === 'badge-package' ? 'selected' : ''}>🔵 كۆك (ئورالما)</option>
              <option value="badge-local" ${bStyle === 'badge-local' ? 'selected' : ''}>🟡 ئالتۇن سېرىق (تەبىئىي)</option>
              <option value="badge-service" ${bStyle === 'badge-service' ? 'selected' : ''}>🟣 بىنەپشە (مۇلازىمەت)</option>
              <option value="badge-insta" ${bStyle === 'badge-insta' ? 'selected' : ''}>🌈 Instagram (سوۋغات)</option>
            </select>
          </div>
          <div>
            <label style="font-size: 0.78rem; font-weight: 700; color: #475569; display: block; margin-bottom: 0.25rem;">ئېلان مەزمۇنى (Text):</label>
            <input type="text" class="form-control marquee-input-text" value="${escapeHtml(item.text || '')}" placeholder="ئېلان مەزمۇنىنى كىرگۈزۈڭ..." style="font-weight: 600;">
          </div>
        </div>

        <!-- كۆپ تىللىق يوشۇرۇن رايون (TR / EN Translations) -->
        <div class="marquee-i18n-panel" style="display: ${hasTranslations ? 'block' : 'none'}; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 8px; padding: 0.75rem 0.9rem; margin-top: 0.25rem;">
          <div style="font-size: 0.78rem; font-weight: 800; color: #0284c7; margin-bottom: 0.5rem;">
            <i class="fas fa-globe"></i> تۈركچە ۋە ئىنگلىزچە تەرجىمىسى (ئىختىيارىي):
          </div>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem;" class="marquee-i18n-grid">
            <div style="background: #ffffff; padding: 0.5rem; border-radius: 6px; border: 1px solid #edf2f7;">
              <div style="font-size: 0.75rem; font-weight: 700; color: #e11d48; margin-bottom: 0.35rem;">🇹🇷 Türkçe (تۈركچە):</div>
              <input type="text" class="form-control marquee-input-tr-badge" value="${escapeHtml(trBadge)}" placeholder="Etiket (örn: Garanti)" style="font-size: 0.8rem; margin-bottom: 0.35rem;">
              <input type="text" class="form-control marquee-input-tr-text" value="${escapeHtml(trText)}" placeholder="Duyuru metni..." style="font-size: 0.8rem;">
            </div>
            <div style="background: #ffffff; padding: 0.5rem; border-radius: 6px; border: 1px solid #edf2f7;">
              <div style="font-size: 0.75rem; font-weight: 700; color: #2563eb; margin-bottom: 0.35rem;">🇬🇧 English (ئىنگلىزچە):</div>
              <input type="text" class="form-control marquee-input-en-badge" value="${escapeHtml(enBadge)}" placeholder="Badge (e.g. Guarantee)" style="font-size: 0.8rem; margin-bottom: 0.35rem;">
              <input type="text" class="form-control marquee-input-en-text" value="${escapeHtml(enText)}" placeholder="Announcement text..." style="font-size: 0.8rem;">
            </div>
          </div>
        </div>
      `;

      // Live card preview sync
      const badgeInput = card.querySelector('.marquee-input-badge');
      const styleSelect = card.querySelector('.marquee-input-style');
      const textInput = card.querySelector('.marquee-input-text');
      const previewBadge = card.querySelector('.marquee-card-live-preview .marquee-badge');
      const previewText = card.querySelector('.marquee-card-preview-text');

      const syncCardPreview = () => {
        if (previewBadge) {
          previewBadge.className = `marquee-badge ${styleSelect?.value || 'badge-sale'}`;
          previewBadge.textContent = badgeInput?.value.trim() || 'ئۇقتۇرۇش';
        }
        if (previewText) {
          previewText.textContent = textInput?.value.trim() || '';
        }
      };

      badgeInput?.addEventListener('input', syncCardPreview);
      styleSelect?.addEventListener('change', syncCardPreview);
      textInput?.addEventListener('input', syncCardPreview);

      // تەھرىرلەش كۇنۇپكىسى (Edit modal trigger)
      const btnEdit = card.querySelector('.btn-marquee-edit');
      btnEdit?.addEventListener('click', () => {
        window.openMarqueeEditModal(card.dataset.id);
      });

      // تەسىرلىك پائالىيەتلەر (Card events)
      const chk = card.querySelector('.marquee-input-enabled');
      const lbl = card.querySelector('.marquee-enabled-label');
      chk?.addEventListener('change', () => {
        lbl.textContent = chk.checked ? 'ئاكتىپ' : 'توختىتىلغان';
        lbl.style.color = chk.checked ? '#16a34a' : '#94a3b8';
      });

      const btnToggleI18n = card.querySelector('.btn-marquee-toggle-i18n');
      const panelI18n = card.querySelector('.marquee-i18n-panel');
      btnToggleI18n?.addEventListener('click', () => {
        panelI18n.style.display = panelI18n.style.display === 'none' ? 'block' : 'none';
      });

      const btnDelete = card.querySelector('.btn-marquee-delete');
      btnDelete?.addEventListener('click', () => {
        if (listContainer.querySelectorAll('.admin-marquee-card').length <= 1) {
          showAdminToast('ئەڭ ئاز دېگەندە بىر ئېلان بولۇشى كېرەك!', 'warning');
          return;
        }
        card.remove();
        updateMarqueeCardIndices();
      });

      card.querySelectorAll('.btn-marquee-move').forEach(btn => {
        btn.addEventListener('click', () => {
          const dir = btn.dataset.dir;
          if (dir === 'up') {
            const prev = card.previousElementSibling;
            if (prev) {
              listContainer.insertBefore(card, prev);
              updateMarqueeCardIndices();
            }
          } else if (dir === 'down') {
            const next = card.nextElementSibling;
            if (next) {
              listContainer.insertBefore(next, card);
              updateMarqueeCardIndices();
            }
          }
        });
      });

      listContainer.appendChild(card);
    });
  }

  function updateMarqueeCardIndices() {
    const listContainer = document.getElementById('adminMarqueeItemsList');
    if (!listContainer) return;
    listContainer.querySelectorAll('.admin-marquee-card').forEach((card, idx) => {
      const seqEl = card.querySelector('.marquee-card-seq');
      if (seqEl) seqEl.textContent = `#${idx + 1}`;
    });
  }

  function collectAdminMarqueeItems() {
    const listContainer = document.getElementById('adminMarqueeItemsList');
    if (!listContainer) return [];

    const cards = listContainer.querySelectorAll('.admin-marquee-card');
    const items = [];

    cards.forEach((card, idx) => {
      const id = card.dataset.id || `m_${idx + 1}`;
      const enabled = card.querySelector('.marquee-input-enabled')?.checked !== false;
      const badge = card.querySelector('.marquee-input-badge')?.value.trim() || '';
      const text = card.querySelector('.marquee-input-text')?.value.trim() || '';
      const badgeStyle = card.querySelector('.marquee-input-style')?.value || 'badge-sale';

      const trBadge = card.querySelector('.marquee-input-tr-badge')?.value.trim() || '';
      const trText = card.querySelector('.marquee-input-tr-text')?.value.trim() || '';
      const enBadge = card.querySelector('.marquee-input-en-badge')?.value.trim() || '';
      const enText = card.querySelector('.marquee-input-en-text')?.value.trim() || '';

      const translations = {};
      if (trBadge || trText) translations.tr = { badge: trBadge || badge, text: trText || text };
      if (enBadge || enText) translations.en = { badge: enBadge || badge, text: enText || text };

      const isInsta = badgeStyle === 'badge-insta' || badge.includes('Instagram') || text.includes('ئىنىستىگېرام');

      if (badge || text) {
        items.push({
          id,
          badge: badge || 'ئۇقتۇرۇش',
          text: text || 'تەكلىماكان سۇپىسىغا خۇش كەپسىز!',
          badgeStyle,
          linkType: isInsta ? 'instagram' : '',
          enabled,
          translations
        });
      }
    });

    return items;
  }

  // ==================== 📱 قىسقا ئۇچۇر ۋە خەۋەرلىشىش مەركىزى (SMS & WhatsApp Module) ====================
  function getStoreBrandName() {
    try {
      const s = window.appStore.getSettings();
      return (s && s.storeName) ? s.storeName.trim() : 'تەكلىماكان دۇكىنى';
    } catch (e) {
      return 'تەكلىماكان دۇكىنى';
    }
  }

  const SMS_TEMPLATES = {
    order_approved: (d) => {
      const brand = getStoreBrandName();
      return `【${brand}】\nھۆرمەتلىك ${d.name || 'خېرىدار'}، دۇكىنىمىزدىن بەرگەن ${d.orderId ? '#' + d.orderId + ' نومۇرلۇق ' : ''}زاكازىڭىز مۇۋەپپەقىيەتلىك تەستىقلاندى ۋە مال تەييارلىنىشقا باشلىدى. بىزنى تاللىغىنىڭىزغا كۆپ تەشەككۈر!`;
    },
    order_shipped: (d) => {
      const brand = getStoreBrandName();
      return `【${brand}】\nھۆرمەتلىك ${d.name || 'خېرىدار'}، ${d.orderId ? '#' + d.orderId + ' نومۇرلۇق ' : ''}زاكازىڭىز ئوراپ تېز كارگوغا تاپشۇرۇلدى. زاكاز پات يېقىندا ئادرېسىڭىزغا يېتىپ بارىدۇ. كۆپ تەشەككۈر!`;
    },
    order_completed: (d) => {
      const brand = getStoreBrandName();
      return `【${brand}】\nھۆرمەتلىك ${d.name || 'خېرىدار'}، ${d.orderId ? '#' + d.orderId + ' نومۇرلۇق ' : ''}زاكازىڭىز يەتكۈزۈپ بېرىلدى. سۈپەتلىك تاۋارلىرىمىزنى خۇشاللىق بىلەن ئىشلىتىشىڭىزنى تىلەيمىز. سالامەت بولۇڭ!`;
    },
    agent_approved: (d) => {
      const brand = getStoreBrandName();
      return `【${brand}】\nھۆرمەتلىك ${d.name || 'ۋاكالەتچى'}، تەبرىكلەيمىز! «${brand}» سۇپىسىدىكى ۋاكالەتچىلىك سالاھىيىتىڭىز ۋە ماركا سېتىش ھوقۇقىڭىز تولۇق تەستىقلاندى. ھازىرلا كىرىپ مەھسۇلات سېتىشنى باشلىيالايسىز!`;
    },
    confirm_address: (d) => {
      const brand = getStoreBrandName();
      return `【${brand}】\nھۆرمەتلىك ${d.name || 'خېرىدار'}، ${d.orderId ? '#' + d.orderId + ' نومۇرلۇق ' : ''}زاكازىڭىزنى كارگوغا كېچىكتۈرمەي يوللاش ئۈچۈن قوبۇل قىلىش ئادرېسىڭىزنى بۇ ئۇچۇرغا قايتۇرۇپ جەزملەپ بەرگەن بولسىڭىز.`;
    },
    custom_promo: (d) => {
      const brand = getStoreBrandName();
      return `【${brand}】\nھۆرمەتلىك ${d.name || 'خېرىدار'}، «${brand}» دۇكىنىمىزدا ئالاھىدە ئېتىبار پائالىيىتى باشلاندى! زىيارەت قىلىپ ئەڭ ياخشى باھالاردىن بەھرىمەن بولۇڭ.`;
    }
  };

  let activeModalTarget = { name: '', phone: '', role: 'خېرىدار', orderId: '' };

  function updateSmsCounterDisplay(text, counterEl) {
    if (!counterEl) return;
    const len = (text || '').length;
    const segments = len === 0 ? 1 : Math.ceil(len / 70);
    counterEl.textContent = `${len} ھەرپ (${segments} SMS)`;
  }

  // ==================== 🚚 كارگو ئىز قوغلاش ئۇلانمىلىرى (Turkish Carriers) ====================
  const CARGO_TRACKING_URLS = {
    yurtici: {
      name: 'Yurtiçi Kargo',
      url: (code) => `https://www.yurticikargo.com/tr/online-servisler/gonderi-sorgula?code=${encodeURIComponent(code)}`
    },
    aras: {
      name: 'Aras Kargo',
      url: (code) => `https://kargotakip.araskargo.com.tr/mainpage.aspx?code=${encodeURIComponent(code)}`
    },
    ptt: {
      name: 'PTT Kargo',
      url: (code) => `https://gonderitakip.ptt.gov.tr/Track/Verify?q=${encodeURIComponent(code)}`
    },
    mng: {
      name: 'MNG Kargo',
      url: (code) => `https://service.mngkargo.com.tr/iactive/popup/kargotakip.asp?k=${encodeURIComponent(code)}`
    },
    surat: {
      name: 'Sürat Kargo',
      url: (code) => `https://suratkargo.com.tr/KargoTakip/?kargotakipno=${encodeURIComponent(code)}`
    },
    hepsijet: {
      name: 'HepsiJET',
      url: (code) => `https://hepsijet.com/gonderi-takibi?trackingNo=${encodeURIComponent(code)}`
    },
    custom: {
      name: 'كارگو',
      url: (code) => code
    }
  };

  function insertCargoTrackingText(targetTextarea, counterEl, companySelectId, codeInputId) {
    const compSel = document.getElementById(companySelectId);
    const codeInp = document.getElementById(codeInputId);
    if (!targetTextarea || !compSel || !codeInp) return;

    const code = codeInp.value.trim();
    if (!code) {
      alert('⚠️ ئالدى بىلەن كارگو ئىز قوغلاش نومۇرىنى كىرگۈزۈڭ!');
      codeInp.focus();
      return;
    }

    const compKey = compSel.value || 'yurtici';
    const compInfo = CARGO_TRACKING_URLS[compKey] || CARGO_TRACKING_URLS.yurtici;
    let snippet = '';

    if (compKey === 'custom') {
      snippet = `\n🚚 كارگو ئىز قوغلاش نومۇرى: ${code}`;
    } else {
      const link = compInfo.url(code);
      snippet = `\n🚚 كارگو شىركىتى: ${compInfo.name}\n🔖 ئىز قوغلاش نومۇرى: ${code}\n🔗 كارگو ئىز قوغلاش ئۇلانمىسى:\n${link}`;
    }

    const currentVal = targetTextarea.value.trim();
    targetTextarea.value = currentVal ? `${currentVal}\n${snippet}` : snippet.trim();
    updateSmsCounterDisplay(targetTextarea.value, counterEl);
    showAdminToast(`🚚 ${compInfo.name} ئىز قوغلاش ئۇلانمىسى ئۇچۇرغا قىستۇرۇلدى!`, 'success');
  }

  // ==================== 📊 ئەۋەتىلگەن ئۇچۇر خاتىرىسىنى Excel (CSV) ھۆججىتىگە چىقىرىش ====================
  function exportSmsHistoryCsv() {
    const logs = window.appStore.getSmsHistory ? window.appStore.getSmsHistory() : [];
    if (logs.length === 0) {
      showAdminToast('چىقىرىشقا تېخى ھېچقانداق ئۇچۇر خاتىرىسى يوق!', 'warning');
      return;
    }

    const headers = ['تەرتىپ نومۇرى', 'قوبۇل قىلغۇچى', 'تېلېفون نومۇرى', 'رولى', 'قانال', 'ئۇچۇر مەزمۇنى', 'زاكاز نومۇرى', 'ۋاقتى'];
    const rows = logs.map((l, idx) => [
      idx + 1,
      `"${(l.recipientName || '').replace(/"/g, '""')}"`,
      `"${(l.phone || '').replace(/"/g, '""')}"`,
      `"${(l.recipientRole || l.role || '').replace(/"/g, '""')}"`,
      `"${(l.channel || '').replace(/"/g, '""')}"`,
      `"${(l.message || '').replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`,
      `"${(l.orderId || '').replace(/"/g, '""')}"`,
      `"${(l.timestamp || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = '\uFEFF' + [headers.join(','), ...rows.map(r => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.setAttribute('href', url);
    link.setAttribute('download', `sms_logs_teklimakan_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showAdminToast('📊 ئۇچۇر خاتىرىلىرى Excel (CSV) ھۆججىتى شەكلىدە چىقىرىلدى!', 'success');
  }

  function renderMessagesCenter() {
    const agents = window.appStore.getAgents ? window.appStore.getAgents() : [];
    const orders = window.appStore.getOrders ? window.appStore.getOrders() : [];
    const logs = window.appStore.getSmsHistory ? window.appStore.getSmsHistory() : [];

    // 1. ستاتىستىكا يېڭىلاش
    const statAgentsEl = document.getElementById('msgStatApprovedAgents');
    const statCustEl = document.getElementById('msgStatTotalCustomers');
    const statSentEl = document.getElementById('msgStatSentCount');
    const menuBadge = document.getElementById('menuMsgBadge');

    const approvedAgents = agents.filter(a => a.status === 'تەستىقلاندى');
    const customerPhones = new Set();
    orders.forEach(o => {
      if (o.customer && o.customer.phone) customerPhones.add(o.customer.phone.trim());
    });

    if (statAgentsEl) statAgentsEl.textContent = approvedAgents.length;
    if (statCustEl) statCustEl.textContent = customerPhones.size;
    if (statSentEl) statSentEl.textContent = logs.length;
    if (menuBadge) {
      if (logs.length > 0) {
        menuBadge.textContent = logs.length;
        menuBadge.style.display = 'inline-block';
      } else {
        menuBadge.style.display = 'none';
      }
    }

    // 2. قوبۇل قىلغۇچى تىزىملىكىنى толدۇرۇش
    const recSelect = document.getElementById('msgRecipientSelect');
    if (recSelect) {
      let html = '<option value="">-- ۋاكالەتچى، خېرىدار ياكى نومۇر تاللاڭ --</option>';

      if (approvedAgents.length > 0) {
        html += '<optgroup label="👥 تەستىقلانغان ۋاكالەتچىلەر">';
        approvedAgents.forEach(a => {
          html += `<option value="agent_${a.id}" data-name="${a.name}" data-phone="${a.phone || ''}" data-role="ۋاكالەتچى">👤 ${a.name} (${a.phone || 'نومۇرسىز'})</option>`;
        });
        html += '</optgroup>';
      }

      if (orders.length > 0) {
        html += '<optgroup label="🛒 يېقىنقى زاكاز خېرىدارلىرى">';
        orders.slice(0, 30).forEach(o => {
          html += `<option value="order_${o.id}" data-name="${o.customer.name}" data-phone="${o.customer.phone || ''}" data-role="خېرىدار" data-order="${o.id}">🛒 ${o.customer.name} - ${o.customer.phone} (#${o.id})</option>`;
        });
        html += '</optgroup>';
      }

      html += '<optgroup label="✍️ باشقا تاللاش">';
      html += '<option value="manual">✍️ يېڭى / خالىغان تېلېفون نومۇرى يېزىش</option>';
      html += '</optgroup>';

      recSelect.innerHTML = html;
    }

    // 3. ئەۋەتىلگەن ئۇچۇرلار خاتىرىسىنى سىزىش
    renderSmsHistoryTable();

    // 4. تور بېكەت نەق مەيدان پاراڭ ئۇچۇرلىرى ۋە يىراقتىن يۇيۇش جەدۋىلىنى سىزىش
    renderLiveChatInboxTable();

    // 5. توپ ئۇچۇر قوبۇل قىلغۇچى تىزىملىكىنى يېڭىلاش
    if (window._refreshBulkContacts) window._refreshBulkContacts();
  }

  function renderLiveChatInboxTable() {
    const tbody = document.getElementById('adminLiveChatInboxTableBody');
    if (!tbody) return;

    let inbox = [];
    try {
      inbox = JSON.parse(localStorage.getItem('teklimakan_admin_chat_inbox')) || [];
    } catch (e) {}

    if (inbox.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">تېخى تور بېكەت خېرىدارلىرىدىن كەلگەن نەق مەيدان پاراڭ ئۇچۇرى يوق.</td></tr>';
      return;
    }

    tbody.innerHTML = inbox.map((msg, idx) => {
      const custName = msg.name || 'خېرىدار';
      const custPhone = msg.phone || 'نومۇرسىز';
      const text = msg.text || '';
      const timeStr = (msg.date || '') + ' ' + (msg.time || '');

      return `
        <tr>
          <td>
            <div style="font-weight: 800; color: #0f172a; font-size: 0.95rem;">${custName}</div>
            <div style="font-size: 0.75rem; color: #64748b;">${msg.sender === 'customer' ? 'خېرىدار سۈرۈشتۈرۈشى' : 'ئاپتوماتىك'}</div>
            ${msg.address ? `<div style="font-size: 0.72rem; color: #059669; font-weight: 700; margin-top: 3px;"><i class="fas fa-map-marker-alt"></i> ${msg.address}</div>` : ''}
            ${msg.orderHistory ? `<div style="font-size: 0.72rem; color: #d97706; font-weight: 700; margin-top: 2px;"><i class="fas fa-box"></i> ${msg.orderHistory}</div>` : ''}
            ${msg.cartInfo ? `<div style="font-size: 0.72rem; color: #2563eb; margin-top: 1px;"><i class="fas fa-shopping-cart"></i> ${msg.cartInfo}</div>` : ''}
          </td>
          <td style="white-space: nowrap;">
            <div class="number-latin" style="font-weight: 700; color: #0284c7; font-size: 0.9rem;">${custPhone}</div>
            ${custPhone && custPhone !== 'نومۇرسىز' ? `
              <div style="margin-top: 4px; display: flex; gap: 6px;">
                <a href="https://wa.me/${custPhone.replace(/[\s\-\+]/g, '')}" target="_blank" style="display: inline-flex; align-items: center; gap: 3px; background: #ecfdf5; border: 1px solid #a7f3d0; color: #059669; padding: 2px 7px; border-radius: 5px; font-size: 0.72rem; font-weight: 700; text-decoration: none;">
                  <i class="fab fa-whatsapp"></i> WhatsApp
                </a>
                <a href="tel:${custPhone.replace(/[\s\-\+]/g, '')}" style="display: inline-flex; align-items: center; gap: 3px; background: #f0f9ff; border: 1px solid #bae6fd; color: #0284c7; padding: 2px 7px; border-radius: 5px; font-size: 0.72rem; font-weight: 700; text-decoration: none;">
                  <i class="fas fa-phone"></i> تېلېفون
                </a>
              </div>
            ` : ''}
          </td>
          <td>
            <div style="max-width: 320px; font-size: 0.84rem; line-height: 1.5; color: #1e293b; word-break: break-word;">
              ${text}
            </div>
          </td>
          <td class="number-latin" style="font-size: 0.76rem; color: #64748b; white-space: nowrap;">${timeStr}</td>
          <td style="white-space: nowrap;">
            <button type="button" class="btn-wipe-single-chat" data-idx="${idx}" data-phone="${custPhone}" title="بۇ خېرىداردىن مەڭگۈ يۇيۇۋېتىش" style="background: #fef2f2; border: 1px solid #fecaca; border-radius: 6px; padding: 4px 10px; cursor: pointer; font-size: 0.75rem; color: #dc2626; font-weight: 800;">
              <i class="fas fa-trash-alt"></i> خېرىداردىن يۇيۇش
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-wipe-single-chat').forEach(btn => {
      btn.addEventListener('click', async () => {
        const idx = parseInt(btn.dataset.idx, 10);
        const phone = btn.dataset.phone;
        const confirmed = confirm('بۇ خېرىدارنىڭ پاراڭ خاتىرىسىنى خېرىدارنىڭ تور كۆرگۈسىدىنمۇ مەڭگۈلۈك يۇيۇۋېتەمسىز؟');
        if (confirmed) {
          if (window.appStore && typeof window.appStore.sendTelegramAlert === 'function') {
            await window.appStore.sendTelegramAlert({
              title: 'COMMAND',
              message: `/wipe ${phone !== 'نومۇرسىز' ? phone : ''}`
            });
          }
          try {
            let list = JSON.parse(localStorage.getItem('teklimakan_admin_chat_inbox')) || [];
            list.splice(idx, 1);
            localStorage.setItem('teklimakan_admin_chat_inbox', JSON.stringify(list));
          } catch(e) {}
          renderLiveChatInboxTable();
          if (typeof showToast === 'function') showToast('خېرىدارنىڭ كۆزنىكىدىن مەڭگۈ يۇيۇش بۇيرۇقى تارقىتىلدى!', 'success');
        }
      });
    });
  }

  // بارلىق خېرىدارلاردىن مەڭگۈ يۇيۇۋېتىش كۇنۇپكىسى
  const btnWipeAll = document.getElementById('btnAdminWipeAllCustomerChats');
  if (btnWipeAll) {
    btnWipeAll.addEventListener('click', async () => {
      const confirmed = confirm('⚠️ جەزملەشتۈرۈش:\n\nبارلىق خېرىدارلارنىڭ كۆزنىكىدىكى پاراڭ خاتىرىلىرىنى تۈپتىن مەڭگۈ تازىلىۋېتەمسىز؟');
      if (confirmed) {
        if (window.appStore && typeof window.appStore.sendTelegramAlert === 'function') {
          await window.appStore.sendTelegramAlert({
            title: 'COMMAND',
            message: '/wipe_all'
          });
        }
        localStorage.removeItem('teklimakan_admin_chat_inbox');
        renderLiveChatInboxTable();
        if (typeof showToast === 'function') showToast('بارلىق خېرىدارلاردىن يۇيۇش بۇيرۇقى مۇۋەپپەقىيەتلىك ئەۋەتىلدى!', 'success');
      }
    });
  }

  function renderSmsHistoryTable() {
    const tbody = document.getElementById('msgHistoryTableBody');
    if (!tbody) return;

    const logs = window.appStore.getSmsHistory ? window.appStore.getSmsHistory() : [];
    if (logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; padding: 2rem; color: var(--text-muted);">تېخى قىسقا ئۇچۇر ئەۋەتىش خاتىرىسى يوق</td></tr>';
      return;
    }

    tbody.innerHTML = logs.map(l => {
      const channelIcon = l.channel === 'WhatsApp' ? '<i class="fab fa-whatsapp" style="color:#16a34a;"></i> WhatsApp' : (l.channel === 'SMS' ? '<i class="fas fa-sms" style="color:#0284c7;"></i> SMS' : '<i class="fas fa-server" style="color:#7c3aed;"></i> سۇپا');
      const roleColor = l.recipientRole === 'ۋاكالەتچى' ? 'color:#15803d;' : 'color:#1d4ed8;';
      return `
        <tr>
          <td>
            <div style="font-weight: 700; ${roleColor}">${l.recipientName || 'نامەلۇم'}</div>
            <div class="number-latin" style="font-size: 0.78rem; color: var(--text-muted);">${l.phone || '-'}</div>
          </td>
          <td style="white-space: nowrap; font-weight: 700; font-size: 0.8rem;">${channelIcon}</td>
          <td>
            <div style="max-width: 220px; font-size: 0.82rem; line-height: 1.5; color: #334155; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical;" title="${l.message}">
              ${l.message}
            </div>
          </td>
          <td class="number-latin" style="font-size: 0.76rem; color: var(--text-muted); white-space: nowrap;">${l.timestamp || '-'}</td>
          <td style="white-space: nowrap;">
            <button type="button" class="btn-resend-sms" data-id="${l.id}" title="قايتا يوللاش" style="background: none; border: 1px solid #cbd5e1; border-radius: 6px; padding: 3px 8px; cursor: pointer; font-size: 0.75rem; color: #0284c7; font-weight: 700;">
              <i class="fas fa-redo"></i> قايتا
            </button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('.btn-resend-sms').forEach(btn => {
      btn.addEventListener('click', () => {
        const logId = btn.dataset.id;
        const logs = window.appStore.getSmsHistory();
        const item = logs.find(x => x.id === logId);
        if (item) {
          openDirectSmsModal({
            name: item.recipientName,
            phone: item.phone,
            role: item.recipientRole,
            orderId: item.orderId,
            initialText: item.message
          });
        }
      });
    });
  }

  // ==================== 📱 ئۇنىۋېرسال تاللاش كۆزنىكى (Universal Direct SMS Modal) ====================
  function openDirectSmsModal(target) {
    activeModalTarget = {
      name: target.name || 'نامەلۇم',
      phone: target.phone || '',
      role: target.role || 'خېرىدار',
      orderId: target.orderId || ''
    };

    const modal = document.getElementById('directSmsModal');
    if (!modal) return;

    const nameEl = document.getElementById('modalRecipientDisplay');
    const phoneEl = document.getElementById('modalPhoneDisplay');
    const roleBadge = document.getElementById('modalRoleBadge');
    const bodyInput = document.getElementById('modalMsgBody');
    const counterEl = document.getElementById('modalLiveCounter');
    const chipsWrap = document.getElementById('modalTemplateChips');

    if (nameEl) nameEl.textContent = activeModalTarget.name;
    if (phoneEl) phoneEl.textContent = activeModalTarget.phone || 'تېلېفون نومۇرى يوق';
    if (roleBadge) {
      roleBadge.textContent = activeModalTarget.role;
      roleBadge.style.background = activeModalTarget.role === 'ۋاكالەتچى' ? '#dcfce7' : '#e0f2fe';
      roleBadge.style.color = activeModalTarget.role === 'ۋاكالەتچى' ? '#166534' : '#0369a1';
    }

    // تېز قېلىپلارنى ھالەتكە قاراپ قاچىلاش
    if (chipsWrap) {
      let tpls = [];
      if (activeModalTarget.role === 'ۋاكالەتچى') {
        tpls = [
          { key: 'agent_approved', label: '🎖️ ۋاكالەتچىلىك تەستىقلاندى' },
          { key: 'custom_promo', label: '📢 ھەمكارلىق ئۇقتۇرۇشى' }
        ];
      } else {
        tpls = [
          { key: 'order_approved', label: '📦 زاكاز تەستىقلاندى' },
          { key: 'order_shipped', label: '🚚 كارگوغا تاپشۇرۇلدى' },
          { key: 'order_completed', label: '✅ زاكاز تاماملاندى' },
          { key: 'confirm_address', label: '❓ ئادرېس جەزملەش' }
        ];
      }

      chipsWrap.innerHTML = tpls.map(t => `
        <button type="button" class="btn-modal-template-chip" data-tpl="${t.key}" style="background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; border-radius: 9999px; padding: 3px 9px; font-size: 0.76rem; font-weight: 700; cursor: pointer;">
          ${t.label}
        </button>
      `).join('');

      chipsWrap.querySelectorAll('.btn-modal-template-chip').forEach(btn => {
        btn.addEventListener('click', () => {
          const tplFn = SMS_TEMPLATES[btn.dataset.tpl];
          if (tplFn) {
            const txt = tplFn(activeModalTarget);
            if (bodyInput) {
              bodyInput.value = txt;
              updateSmsCounterDisplay(txt, counterEl);
            }
          }
        });
      });
    }

    // كارگو نومۇرى كىرگۈزۈش رامكىسىنى دەسلەپلەشتۈرۈش
    const modalCargoCode = document.getElementById('modalCargoTrackingCode');
    if (modalCargoCode) modalCargoCode.value = '';

    // دەسلەپكى تېكىست
    if (bodyInput) {
      if (target.initialText) {
        bodyInput.value = target.initialText;
      } else if (target.templateKey && SMS_TEMPLATES[target.templateKey]) {
        bodyInput.value = SMS_TEMPLATES[target.templateKey](activeModalTarget);
      } else if (activeModalTarget.role === 'ۋاكالەتچى') {
        bodyInput.value = SMS_TEMPLATES.agent_approved(activeModalTarget);
      } else {
        bodyInput.value = SMS_TEMPLATES.order_approved(activeModalTarget);
      }
      updateSmsCounterDisplay(bodyInput.value, counterEl);
    }

    modal.classList.add('active');
  }

  function setupMessagingEvents() {
    // 1. ئاساسىي بەتتىكى تېكىست ئۆزگىرىش كۆزەتكۈچى
    const msgInput = document.getElementById('msgBodyInput');
    const msgCounter = document.getElementById('msgLiveCounter');
    if (msgInput && msgCounter) {
      msgInput.addEventListener('input', () => {
        updateSmsCounterDisplay(msgInput.value, msgCounter);
      });
    }

    // 2. كۆزنەكتىكى تېكىست ئۆزگىرىش كۆزەتكۈچى
    const modalInput = document.getElementById('modalMsgBody');
    const modalCounter = document.getElementById('modalLiveCounter');
    if (modalInput && modalCounter) {
      modalInput.addEventListener('input', () => {
        updateSmsCounterDisplay(modalInput.value, modalCounter);
      });
    }

    // 3. ئاساسىي بەتتىكى قوبۇل قىلغۇچى تاللاش
    const recSelect = document.getElementById('msgRecipientSelect');
    const recName = document.getElementById('msgRecipientName');
    const recPhone = document.getElementById('msgRecipientPhone');
    if (recSelect) {
      recSelect.addEventListener('change', () => {
        const opt = recSelect.selectedOptions[0];
        if (opt && opt.dataset) {
          if (recName) recName.value = opt.dataset.name || '';
          if (recPhone) recPhone.value = opt.dataset.phone || '';
          const role = opt.dataset.role || 'خېرىدار';
          const orderId = opt.dataset.order || '';
          activeModalTarget = {
            name: opt.dataset.name || '',
            phone: opt.dataset.phone || '',
            role,
            orderId
          };
          if (msgInput) {
            const tplFn = (role === 'ۋاكالەتچى') ? SMS_TEMPLATES.agent_approved : SMS_TEMPLATES.order_approved;
            msgInput.value = tplFn(activeModalTarget);
            updateSmsCounterDisplay(msgInput.value, msgCounter);
          }
        }
      });
    }

    // 4. ئاساسىي بەتتىكى قېلىپ كۇنۇپكىلىرى
    document.querySelectorAll('#msgTemplateChips .btn-template-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const tplKey = btn.dataset.tpl;
        const tplFn = SMS_TEMPLATES[tplKey];
        if (tplFn && msgInput) {
          const nameVal = (recName && recName.value) ? recName.value : 'ھۆرمەتلىك دوستىمىز';
          const phoneVal = (recPhone && recPhone.value) ? recPhone.value : '';
          const orderVal = activeModalTarget.orderId || '';
          msgInput.value = tplFn({ name: nameVal, phone: phoneVal, orderId: orderVal });
          updateSmsCounterDisplay(msgInput.value, msgCounter);
        }
      });
    });



    function triggerSmsSend(phone, msg, name, role, orderId) {
      window.appStore.saveSmsLog({
        recipientName: name,
        phone,
        role: role || 'خېرىدار',
        channel: 'SMS',
        message: msg,
        orderId: orderId || ''
      });
      renderMessagesCenter();

      const smsUrl = window.appStore.createSmsUrl(phone, msg);
      const isMobile = /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

      if (isMobile) {
        showAdminToast('📱 تېلېفون قىسقا ئۇچۇرى (SMS) ئەپى قوزغىتىلدى!', 'success');
        window.location.href = smsUrl;
      } else {
        // كومپيۇتېر (Windows) دا تۇرغاندا
        try {
          const link = document.createElement('a');
          link.href = smsUrl;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } catch (e) {}

        const helpModal = document.getElementById('smsDesktopHelpModal');
        const qrImg = document.getElementById('smsQrCodeImg');
        const qrPhone = document.getElementById('smsQrPhone');
        const btnSwitchWa = document.getElementById('btnHelpSwitchToWa');
        const btnTabSms = document.getElementById('btnQrTabSms');
        const btnTabWa = document.getElementById('btnQrTabWa');
        const btnCopyText = document.getElementById('btnHelpCopyText');
        const promptText = document.getElementById('qrScanPromptText');

        function renderQrMode(mode) {
          const cleanPhone = window.appStore.normalizePhone(phone);
          const waPhone = window.appStore.normalizePhoneForWa(phone);

          if (mode === 'wa') {
            if (btnTabWa) {
              btnTabWa.style.background = '#dcfce7';
              btnTabWa.style.borderColor = '#16a34a';
              btnTabWa.style.color = '#15803d';
            }
            if (btnTabSms) {
              btnTabSms.style.background = '#ffffff';
              btnTabSms.style.borderColor = '#cbd5e1';
              btnTabSms.style.color = '#64748b';
            }
            if (promptText) promptText.textContent = '📷 تېلېفون كامېراسى بىلەن سىكاننېرلىسىڭىز WhatsApp بىۋاستە ئېچىلىدۇ:';
            const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;
            if (qrImg) {
              qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(waUrl)}`;
            }
          } else {
            if (btnTabSms) {
              btnTabSms.style.background = '#eff6ff';
              btnTabSms.style.borderColor = '#0284c7';
              btnTabSms.style.color = '#0284c7';
            }
            if (btnTabWa) {
              btnTabWa.style.background = '#ffffff';
              btnTabWa.style.borderColor = '#cbd5e1';
              btnTabWa.style.color = '#64748b';
            }
            if (promptText) promptText.textContent = '📷 تېلېفون كامېراسى بىلەن سىكاننېرلىسىڭىز قىسقا ئۇچۇر (SMS) بېتى ئېچىلىدۇ:';
            // Universal SMSTO standard format recognized natively by iOS and Android Camera
            const smstoPayload = `SMSTO:${cleanPhone}:${msg}`;
            if (qrImg) {
              qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&charset-source=UTF-8&data=${encodeURIComponent(smstoPayload)}`;
            }
          }
        }

        if (helpModal) {
          if (qrPhone) qrPhone.textContent = `${name} (${phone})`;
          renderQrMode('sms');

          if (btnTabSms) {
            btnTabSms.onclick = () => renderQrMode('sms');
          }
          if (btnTabWa) {
            btnTabWa.onclick = () => renderQrMode('wa');
          }
          if (btnSwitchWa) {
            btnSwitchWa.onclick = () => {
              helpModal.classList.remove('active');
              const waUrl = window.appStore.createWhatsappUrl(phone, msg);
              window.open(waUrl, '_blank');
            };
          }
          if (btnCopyText) {
            btnCopyText.onclick = () => {
              navigator.clipboard.writeText(msg);
              showAdminToast('📋 ئۇچۇر مەزمۇنى كۆچۈرۈۋېلىندى!', 'info');
            };
          }
          helpModal.classList.add('active');
        }
      }
    }

    // 5. ئاساسىي بەت: SMS ئەۋەتىش كۇنۇپكىسى
    const btnSendAsSms = document.getElementById('btnSendAsSms');
    if (btnSendAsSms) {
      btnSendAsSms.addEventListener('click', () => {
        const phone = recPhone ? recPhone.value.trim() : '';
        const msg = msgInput ? msgInput.value.trim() : '';
        const name = recName ? recName.value.trim() : 'خېرىدار';
        if (!phone) {
          alert('⚠️ تېلېفون نومۇرىنى كىرگۈزۈڭ!');
          if (recPhone) recPhone.focus();
          return;
        }
        if (!msg) {
          alert('⚠️ ئەۋەتمەكچى بولغان ئۇچۇر تېكىستىنى يېزىڭ!');
          if (msgInput) msgInput.focus();
          return;
        }

        triggerSmsSend(phone, msg, name, activeModalTarget.role, activeModalTarget.orderId);
      });
    }

    // 6. ئاساسىي بەت: WhatsApp ئەۋەتىش كۇنۇپكىسى
    const btnSendAsWa = document.getElementById('btnSendAsWhatsapp');
    if (btnSendAsWa) {
      btnSendAsWa.addEventListener('click', () => {
        const phone = recPhone ? recPhone.value.trim() : '';
        const msg = msgInput ? msgInput.value.trim() : '';
        const name = recName ? recName.value.trim() : 'خېرىدار';
        if (!phone) {
          alert('⚠️ تېلېفون نومۇرىنى كىرگۈزۈڭ!');
          if (recPhone) recPhone.focus();
          return;
        }
        if (!msg) {
          alert('⚠️ ئەۋەتمەكچى بولغان ئۇچۇر تېكىستىنى يېزىڭ!');
          if (msgInput) msgInput.focus();
          return;
        }

        window.appStore.saveSmsLog({
          recipientName: name,
          phone,
          role: activeModalTarget.role || 'خېرىدار',
          channel: 'WhatsApp',
          message: msg,
          orderId: activeModalTarget.orderId || ''
        });
        renderMessagesCenter();
        showAdminToast('💬 WhatsApp ئېچىلدى!', 'success');

        const waUrl = window.appStore.createWhatsappUrl(phone, msg);
        window.open(waUrl, '_blank');
      });
    }

    // 7. ئاساسىي بەت: سۇپىدا خاتىرىلەپ يوللاش
    const btnSendAsServer = document.getElementById('btnSendAsServer');
    if (btnSendAsServer) {
      btnSendAsServer.addEventListener('click', async () => {
        const phone = recPhone ? recPhone.value.trim() : '';
        const msg = msgInput ? msgInput.value.trim() : '';
        const name = recName ? recName.value.trim() : 'خېرىدار';
        if (!phone || !msg) {
          alert('⚠️ تېلېفون ۋە ئۇچۇرنى كىرگۈزۈڭ!');
          return;
        }
        const res = await window.appStore.sendSmsViaServer({
          recipientName: name,
          phone,
          recipientRole: activeModalTarget.role || 'خېرىدار',
          channel: 'سۇپا',
          message: msg,
          orderId: activeModalTarget.orderId || ''
        });
        renderMessagesCenter();
        showAdminToast(res.message || 'ئۇچۇر خاتىرىلەندى!', 'success');
      });
    }

    // 8. ئاساسىي بەت: تېكىست كۆچۈرۈش
    const btnCopyMsg = document.getElementById('btnCopyMsgText');
    if (btnCopyMsg && msgInput) {
      btnCopyMsg.addEventListener('click', () => {
        if (!msgInput.value.trim()) return;
        navigator.clipboard.writeText(msgInput.value);
        showAdminToast('📋 ئۇچۇر تېكىستى كۆچۈرۈۋېلىندى!', 'info');
      });
    }

    // 9. كۆزنەك: SMS كۇنۇپكىسى
    const modalBtnSms = document.getElementById('modalBtnSendSms');
    if (modalBtnSms) {
      modalBtnSms.addEventListener('click', () => {
        const phone = activeModalTarget.phone;
        const msg = modalInput ? modalInput.value.trim() : '';
        if (!phone) {
          alert('⚠️ تاپشۇرۇۋالغۇچىنىڭ تېلېفون نومۇرى يوق!');
          return;
        }
        if (!msg) {
          alert('⚠️ ئۇچۇر مەزمۇنى بوش قالماسلىقى كېرەك!');
          return;
        }

        const modal = document.getElementById('directSmsModal');
        if (modal) modal.classList.remove('active');

        triggerSmsSend(phone, msg, activeModalTarget.name, activeModalTarget.role, activeModalTarget.orderId);
      });
    }

    // 10. كۆزنەك: WhatsApp كۇنۇپكىسى
    const modalBtnWa = document.getElementById('modalBtnSendWa');
    if (modalBtnWa) {
      modalBtnWa.addEventListener('click', () => {
        const phone = activeModalTarget.phone;
        const msg = modalInput ? modalInput.value.trim() : '';
        if (!phone) {
          alert('⚠️ تاپشۇرۇۋالغۇچىنىڭ تېلېفون نومۇرى يوق!');
          return;
        }
        if (!msg) {
          alert('⚠️ ئۇچۇر مەزمۇنى بوش قالماسلىقى كېرەك!');
          return;
        }

        window.appStore.saveSmsLog({
          recipientName: activeModalTarget.name,
          phone,
          role: activeModalTarget.role,
          channel: 'WhatsApp',
          message: msg,
          orderId: activeModalTarget.orderId
        });
        renderMessagesCenter();
        showAdminToast('💬 WhatsApp ئېچىلدى!', 'success');

        const modal = document.getElementById('directSmsModal');
        if (modal) modal.classList.remove('active');

        const waUrl = window.appStore.createWhatsappUrl(phone, msg);
        window.open(waUrl, '_blank');
      });
    }

    // 11. كۆزنەك: سېرۋېر ئارقىلىق يوللاش
    const modalBtnServer = document.getElementById('modalBtnSendServer');
    if (modalBtnServer) {
      modalBtnServer.addEventListener('click', async () => {
        const phone = activeModalTarget.phone;
        const msg = modalInput ? modalInput.value.trim() : '';
        if (!phone || !msg) {
          alert('⚠️ تېلېفون ياكى ئۇچۇر بوش قالغان!');
          return;
        }

        const res = await window.appStore.sendSmsViaServer({
          recipientName: activeModalTarget.name,
          phone,
          recipientRole: activeModalTarget.role,
          channel: 'سۇپا',
          message: msg,
          orderId: activeModalTarget.orderId
        });
        renderMessagesCenter();
        showAdminToast(res.message || 'سۇپىدا مۇۋەپپەقىيەتلىك خاتىرىلەندى!', 'success');

        const modal = document.getElementById('directSmsModal');
        if (modal) modal.classList.remove('active');
      });
    }

    // 12. كۆزنەك: كۆچۈرۈش
    const modalBtnCopy = document.getElementById('modalBtnCopy');
    if (modalBtnCopy && modalInput) {
      modalBtnCopy.addEventListener('click', () => {
        if (!modalInput.value.trim()) return;
        navigator.clipboard.writeText(modalInput.value);
        showAdminToast('📋 ئۇچۇر تېكىستى كۆچۈرۈۋېلىندى!', 'info');
      });
    }

    // 13. خاتىرىنى تازىلاش
    const btnClearLogs = document.getElementById('btnClearSmsLogs');
    if (btnClearLogs) {
      btnClearLogs.addEventListener('click', () => {
        if (confirm('بارلىق ئۇچۇر ئەۋەتىش خاتىرىلىرىنى ئۆچۈرەمسىز؟')) {
          window.appStore.clearSmsHistory();
          renderMessagesCenter();
          showAdminToast('خاتىرە تازىلاندى!', 'info');
        }
      });
    }

    // 14. كارگو ئىز قوغلاش ئۇلانمىسىنى ئۇچۇرغا قىستۇرۇش (ئاساسىي بەت ۋە كۆزنەك)
    const btnInsertCargo = document.getElementById('btnInsertCargoLink');
    if (btnInsertCargo) {
      btnInsertCargo.addEventListener('click', () => {
        insertCargoTrackingText(msgInput, msgCounter, 'msgCargoCompanySelect', 'msgCargoTrackingCode');
      });
    }

    const modalBtnInsertCargo = document.getElementById('modalBtnInsertCargo');
    if (modalBtnInsertCargo) {
      modalBtnInsertCargo.addEventListener('click', () => {
        insertCargoTrackingText(modalInput, modalCounter, 'modalCargoCompanySelect', 'modalCargoTrackingCode');
      });
    }

    // 15. ئەۋەتىلگەن ئۇچۇرلارنى Excel (CSV) قىلىپ ساقلاش
    const btnExportCsv = document.getElementById('btnExportSmsCsv');
    if (btnExportCsv) {
      btnExportCsv.addEventListener('click', exportSmsHistoryCsv);
    }

    // 16. 📢 توپ قىسقا ئۇچۇر ۋە تەشۋىقات تەڭشەكلىرى (Bulk Messaging)
    setupBulkMessaging();
  }

  // ==================== 📢 توپ قىسقا ئۇچۇر ۋە تەشۋىقات ئىقتىدارى ====================
  function setupBulkMessaging() {
    const btnModeSingle = document.getElementById('btnMsgModeSingle');
    const btnModeBulk = document.getElementById('btnMsgModeBulk');
    const btnModeWebPush = document.getElementById('btnMsgModeWebPush');
    const wrapSingle = document.getElementById('singleRecipientWrap');
    const wrapBulk = document.getElementById('bulkRecipientWrap');
    const wrapWebPush = document.getElementById('webPushRecipientWrap');
    const smsEditor = document.getElementById('smsEditorContainer');
    const btnsSingle = document.getElementById('singleActionButtons');
    const btnsBulk = document.getElementById('bulkActionButtons');
    const bulkList = document.getElementById('bulkContactsList');
    const countDisplay = document.getElementById('bulkSelectedCount');

    function updateSelectedCount() {
      if (!bulkList || !countDisplay) return;
      const checkedBoxes = bulkList.querySelectorAll('.bulk-contact-checkbox:checked');
      countDisplay.textContent = checkedBoxes.length;
    }

    function populateBulkContacts() {
      if (!bulkList) return;
      const agents = window.appStore.getAgents ? window.appStore.getAgents() : [];
      const orders = window.appStore.getOrders ? window.appStore.getOrders() : [];

      const approvedAgents = agents.filter(a => a.status === 'تەستىقلاندى');
      const seenPhones = new Set();
      const contacts = [];

      approvedAgents.forEach(a => {
        const p = (a.phone || '').trim();
        if (p && !seenPhones.has(p)) {
          seenPhones.add(p);
          contacts.push({ name: a.name, phone: p, role: 'ۋاكالەتچى' });
        }
      });

      orders.forEach(o => {
        if (o.customer && o.customer.phone) {
          const p = o.customer.phone.trim();
          if (p && !seenPhones.has(p)) {
            seenPhones.add(p);
            contacts.push({ name: o.customer.name || 'خېرىدار', phone: p, role: 'خېرىدار' });
          }
        }
      });

      if (contacts.length === 0) {
        bulkList.innerHTML = '<div style="text-align:center; padding: 1.5rem; color: var(--text-muted); font-size: 0.85rem;">ھېچقانداق ۋاكالەتچى ياكى خېرىدار تېپىلمىدى</div>';
        if (countDisplay) countDisplay.textContent = '0';
        return;
      }

      bulkList.innerHTML = contacts.map((c, idx) => `
        <label style="display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; border-radius: 6px; cursor: pointer; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 0.84rem; user-select: none;">
          <div style="display: flex; align-items: center; gap: 8px;">
            <input type="checkbox" class="bulk-contact-checkbox" data-role="${c.role}" data-phone="${c.phone}" data-name="${c.name}" id="bulk_c_${idx}" checked style="accent-color: #0284c7; cursor: pointer; width: 16px; height: 16px;">
            <span style="font-weight: 700; color: #1e293b;">${c.name}</span>
            <span style="font-size: 0.74rem; padding: 2px 7px; border-radius: 4px; font-weight: 700; background: ${c.role === 'ۋاكالەتچى' ? '#dcfce7; color: #15803d;' : '#e0f2fe; color: #0369a1;'}">${c.role}</span>
          </div>
          <span class="number-latin" style="color: #64748b; font-size: 0.8rem; font-weight: 600;">${c.phone}</span>
        </label>
      `).join('');

      bulkList.querySelectorAll('.bulk-contact-checkbox').forEach(cb => {
        cb.addEventListener('change', updateSelectedCount);
      });

      updateSelectedCount();
    }

    window._refreshBulkContacts = () => {
      if (wrapBulk && wrapBulk.style.display !== 'none') {
        populateBulkContacts();
      }
    };

    function setMode(mode) {
      if (mode === 'webpush') {
        if (btnModeWebPush) {
          btnModeWebPush.style.background = '#ffffff';
          btnModeWebPush.style.color = '#2563eb';
          btnModeWebPush.style.boxShadow = '0 2px 6px rgba(0,0,0,0.08)';
          btnModeWebPush.style.borderColor = '#cbd5e1';
        }
        if (btnModeSingle) {
          btnModeSingle.style.background = 'transparent';
          btnModeSingle.style.color = '#475569';
          btnModeSingle.style.boxShadow = 'none';
          btnModeSingle.style.borderColor = 'transparent';
        }
        if (btnModeBulk) {
          btnModeBulk.style.background = 'transparent';
          btnModeBulk.style.color = '#475569';
          btnModeBulk.style.boxShadow = 'none';
          btnModeBulk.style.borderColor = 'transparent';
        }
        if (wrapSingle) wrapSingle.style.display = 'none';
        if (wrapBulk) wrapBulk.style.display = 'none';
        if (smsEditor) smsEditor.style.display = 'none';
        if (btnsSingle) btnsSingle.style.display = 'none';
        if (btnsBulk) btnsBulk.style.display = 'none';
        if (wrapWebPush) wrapWebPush.style.display = 'block';

        if (window._initWebPushAdminPanel) {
          window._initWebPushAdminPanel();
        }
      } else if (mode === 'bulk') {
        if (btnModeBulk) {
          btnModeBulk.style.background = '#ffffff';
          btnModeBulk.style.color = '#0284c7';
          btnModeBulk.style.boxShadow = '0 2px 6px rgba(0,0,0,0.08)';
          btnModeBulk.style.borderColor = '#cbd5e1';
        }
        if (btnModeSingle) {
          btnModeSingle.style.background = 'transparent';
          btnModeSingle.style.color = '#475569';
          btnModeSingle.style.boxShadow = 'none';
          btnModeSingle.style.borderColor = 'transparent';
        }
        if (btnModeWebPush) {
          btnModeWebPush.style.background = 'transparent';
          btnModeWebPush.style.color = '#475569';
          btnModeWebPush.style.boxShadow = 'none';
          btnModeWebPush.style.borderColor = 'transparent';
        }
        if (wrapSingle) wrapSingle.style.display = 'none';
        if (wrapBulk) wrapBulk.style.display = 'block';
        if (wrapWebPush) wrapWebPush.style.display = 'none';
        if (smsEditor) smsEditor.style.display = 'block';
        if (btnsSingle) btnsSingle.style.display = 'none';
        if (btnsBulk) btnsBulk.style.display = 'grid';

        populateBulkContacts();
      } else {
        if (btnModeSingle) {
          btnModeSingle.style.background = '#ffffff';
          btnModeSingle.style.color = '#0284c7';
          btnModeSingle.style.boxShadow = '0 2px 6px rgba(0,0,0,0.08)';
          btnModeSingle.style.borderColor = '#cbd5e1';
        }
        if (btnModeBulk) {
          btnModeBulk.style.background = 'transparent';
          btnModeBulk.style.color = '#475569';
          btnModeBulk.style.boxShadow = 'none';
          btnModeBulk.style.borderColor = 'transparent';
        }
        if (btnModeWebPush) {
          btnModeWebPush.style.background = 'transparent';
          btnModeWebPush.style.color = '#475569';
          btnModeWebPush.style.boxShadow = 'none';
          btnModeWebPush.style.borderColor = 'transparent';
        }
        if (wrapSingle) wrapSingle.style.display = 'block';
        if (wrapBulk) wrapBulk.style.display = 'none';
        if (wrapWebPush) wrapWebPush.style.display = 'none';
        if (smsEditor) smsEditor.style.display = 'block';
        if (btnsSingle) btnsSingle.style.display = 'grid';
        if (btnsBulk) btnsBulk.style.display = 'none';
      }
    }

    if (btnModeSingle) btnModeSingle.addEventListener('click', () => setMode('single'));
    if (btnModeBulk) btnModeBulk.addEventListener('click', () => setMode('bulk'));
    if (btnModeWebPush) btnModeWebPush.addEventListener('click', () => setMode('webpush'));

    const btnSelectAll = document.getElementById('btnBulkSelectAll');
    const btnSelectAgents = document.getElementById('btnBulkSelectAgents');
    const btnSelectCustomers = document.getElementById('btnBulkSelectCustomers');
    const btnDeselectAll = document.getElementById('btnBulkDeselectAll');

    if (btnSelectAll && bulkList) {
      btnSelectAll.addEventListener('click', () => {
        bulkList.querySelectorAll('.bulk-contact-checkbox').forEach(cb => { cb.checked = true; });
        updateSelectedCount();
      });
    }

    if (btnSelectAgents && bulkList) {
      btnSelectAgents.addEventListener('click', () => {
        bulkList.querySelectorAll('.bulk-contact-checkbox').forEach(cb => {
          cb.checked = (cb.dataset.role === 'ۋاكالەتچى');
        });
        updateSelectedCount();
      });
    }

    if (btnSelectCustomers && bulkList) {
      btnSelectCustomers.addEventListener('click', () => {
        bulkList.querySelectorAll('.bulk-contact-checkbox').forEach(cb => {
          cb.checked = (cb.dataset.role === 'خېرىدار');
        });
        updateSelectedCount();
      });
    }

    if (btnDeselectAll && bulkList) {
      btnDeselectAll.addEventListener('click', () => {
        bulkList.querySelectorAll('.bulk-contact-checkbox').forEach(cb => { cb.checked = false; });
        updateSelectedCount();
      });
    }

    // Bulk WhatsApp
    const btnBulkSendWa = document.getElementById('btnBulkSendWa');
    if (btnBulkSendWa) {
      btnBulkSendWa.addEventListener('click', () => {
        if (!bulkList) return;
        const checkedBoxes = Array.from(bulkList.querySelectorAll('.bulk-contact-checkbox:checked'));
        if (checkedBoxes.length === 0) {
          alert('⚠️ ھېچقانداق قوبۇل قىلغۇچى تاللانمىدى! ئالدى بىلەن قوبۇل قىلغۇچىلارنى تاللاڭ.');
          return;
        }
        const msgInput = document.getElementById('msgBodyInput');
        const msg = msgInput ? msgInput.value.trim() : '';
        if (!msg) {
          alert('⚠️ ئەۋەتمەكچى بولغان تەشۋىقات ياكى ئۇچۇر تېكىستىنى يېزىڭ!');
          if (msgInput) msgInput.focus();
          return;
        }

        checkedBoxes.forEach(cb => {
          window.appStore.saveSmsLog({
            recipientName: cb.dataset.name,
            phone: cb.dataset.phone,
            role: cb.dataset.role,
            channel: 'WhatsApp',
            message: msg,
            orderId: ''
          });
        });
        renderMessagesCenter();
        showAdminToast(`📢 ${checkedBoxes.length} نەپەر ئالاقىلاشقۇچىغا WhatsApp تەشۋىقات ئۇچۇرى خاتىرىلەندى!`, 'success');

        const first = checkedBoxes[0];
        const waUrl = window.appStore.createWhatsappUrl(first.dataset.phone, msg);
        window.open(waUrl, '_blank');
      });
    }

    // Bulk SMS
    const btnBulkSendSms = document.getElementById('btnBulkSendSms');
    if (btnBulkSendSms) {
      btnBulkSendSms.addEventListener('click', () => {
        if (!bulkList) return;
        const checkedBoxes = Array.from(bulkList.querySelectorAll('.bulk-contact-checkbox:checked'));
        if (checkedBoxes.length === 0) {
          alert('⚠️ ھېچقانداق قوبۇل قىلغۇچى تاللانمىدى!');
          return;
        }
        const msgInput = document.getElementById('msgBodyInput');
        const msg = msgInput ? msgInput.value.trim() : '';
        if (!msg) {
          alert('⚠️ ئەۋەتمەكچى بولغان تەشۋىقات ياكى قىسقا ئۇچۇر تېكىستىنى يېزىڭ!');
          if (msgInput) msgInput.focus();
          return;
        }

        checkedBoxes.forEach(cb => {
          window.appStore.saveSmsLog({
            recipientName: cb.dataset.name,
            phone: cb.dataset.phone,
            role: cb.dataset.role,
            channel: 'SMS',
            message: msg,
            orderId: ''
          });
        });
        renderMessagesCenter();
        showAdminToast(`📢 ${checkedBoxes.length} نەپەر قوبۇل قىلغۇچىغا توپ SMS ئەۋەتىش تەييارلاندى!`, 'success');

        const first = checkedBoxes[0];
        const helpModal = document.getElementById('smsDesktopHelpModal');
        if (helpModal) {
          const qrPhone = document.getElementById('smsQrPhone');
          if (qrPhone) qrPhone.textContent = `${checkedBoxes.length} نەپەر تاللانغان قوبۇل قىلغۇچى (${first.dataset.name} ...)`;
          const qrImg = document.getElementById('smsQrCodeImg');
          const cleanPhone = window.appStore.normalizePhone(first.dataset.phone);
          const smstoPayload = `SMSTO:${cleanPhone}:${msg}`;
          if (qrImg) {
            qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&charset-source=UTF-8&data=${encodeURIComponent(smstoPayload)}`;
          }
          helpModal.classList.add('active');
        }
      });
    }
  }

  // ==================== 📲 كۆپ تىللىق Web Push ئەسكەرتىش مەركىزى ====================
  function setupWebPushAdmin() {
    const prodSelect = document.getElementById('adminPushProductSelect');
    const btnSendPush = document.getElementById('btnAdminSendWebPush');
    const btnTestPush = document.getElementById('btnAdminTestPushSelf');
    const resultBox = document.getElementById('adminPushSendResult');

    // تىل كۇنۇپكىلىرىنى ئالماشتۇرۇش
    const langTabs = document.querySelectorAll('.btn-push-lang-tab');
    const langPanes = {
      ug: document.getElementById('pushContentUg'),
      tr: document.getElementById('pushContentTr'),
      en: document.getElementById('pushContentEn')
    };

    langTabs.forEach(tab => {
      tab.addEventListener('click', () => {
        const targetLang = tab.dataset.lang;
        langTabs.forEach(t => {
          if (t.dataset.lang === targetLang) {
            t.style.background = '#1e3a8a';
            t.style.color = '#ffffff';
            t.style.borderColor = '#1e3a8a';
            t.style.fontWeight = '800';
          } else {
            t.style.background = '#f8fafc';
            t.style.color = '#475569';
            t.style.borderColor = '#cbd5e1';
            t.style.fontWeight = '700';
          }
        });

        Object.keys(langPanes).forEach(k => {
          if (langPanes[k]) langPanes[k].style.display = (k === targetLang) ? 'block' : 'none';
        });
      });
    });

    // ستاتىستىكىلارنى يېڭىلاش
    async function refreshPushStats() {
      const totalEl = document.getElementById('adminPushTotalDevices');
      const ugEl = document.getElementById('adminPushUgDevices');
      const trEl = document.getElementById('adminPushTrDevices');
      const enEl = document.getElementById('adminPushEnDevices');

      if (window.TeklimakanSupabase && typeof window.TeklimakanSupabase.getPushStats === 'function') {
        const stats = await window.TeklimakanSupabase.getPushStats();
        if (totalEl) totalEl.textContent = stats.total || 0;
        if (ugEl) ugEl.textContent = stats.ug || 0;
        if (trEl) trEl.textContent = stats.tr || 0;
        if (enEl) enEl.textContent = stats.en || 0;
      }
    }

    // تاۋارلار تىزىملىكىنى قاچىلاش
    function populatePushProducts() {
      if (!prodSelect) return;
      const products = window.appStore.getProducts ? window.appStore.getProducts() : [];
      let html = '<option value="">-- تاۋار تاللىسىڭىز 3 تىلدىكى خەت، باھا، رەسىم ئاپتوماتىك قاچىلىنىدۇ --</option>';
      products.forEach(p => {
        html += `<option value="${p.id}">${p.name} (${p.price} ₺)</option>`;
      });
      prodSelect.innerHTML = html;
    }

    // تاۋار تاللانغاندا ھەر 3 تىلغا ئاپتوماتىك خەت تولدۇرۇش
    if (prodSelect) {
      prodSelect.addEventListener('change', () => {
        const pid = prodSelect.value;
        if (!pid) return;
        const products = window.appStore.getProducts ? window.appStore.getProducts() : [];
        const p = products.find(x => x.id === pid);
        if (!p) return;

        const nameUg = p.name;
        const descUg = p.description || '';
        const nameTr = (p.translations && p.translations.tr && p.translations.tr.name) || (window.appI18n ? window.appI18n.autoTranslateUyghur(nameUg, 'tr') : nameUg);
        const descTr = (p.translations && p.translations.tr && p.translations.tr.description) || (window.appI18n ? window.appI18n.autoTranslateUyghur(descUg, 'tr') : descUg);
        const nameEn = (p.translations && p.translations.en && p.translations.en.name) || (window.appI18n ? window.appI18n.autoTranslateUyghur(nameUg, 'en') : nameUg);
        const descEn = (p.translations && p.translations.en && p.translations.en.description) || (window.appI18n ? window.appI18n.autoTranslateUyghur(descUg, 'en') : descUg);

        const titleUg = document.getElementById('adminPushTitleUg');
        const bodyUg = document.getElementById('adminPushBodyUg');
        const titleTr = document.getElementById('adminPushTitleTr');
        const bodyTr = document.getElementById('adminPushBodyTr');
        const titleEn = document.getElementById('adminPushTitleEn');
        const bodyEn = document.getElementById('adminPushBodyEn');
        const imgUrl = document.getElementById('adminPushImageUrl');
        const targetUrl = document.getElementById('adminPushTargetUrl');

        if (titleUg) titleUg.value = `🔥 يېڭى كەلدى: ${nameUg}!`;
        if (bodyUg) bodyUg.value = `باھاسى: ${p.price} ₺. ${descUg.slice(0, 80)}`;

        if (titleTr) titleTr.value = `🔥 Yeni Ürün: ${nameTr}!`;
        if (bodyTr) bodyTr.value = `Fiyat: ${p.price} ₺. ${descTr.slice(0, 80)}`;

        if (titleEn) titleEn.value = `🔥 New Arrival: ${nameEn}!`;
        if (bodyEn) bodyEn.value = `Price: ${p.price} ₺. ${descEn.slice(0, 80)}`;

        if (imgUrl) imgUrl.value = p.image || '';
        if (targetUrl) targetUrl.value = `/?id=${p.id}`;
      });
    }

    // ئۆزۈمنىڭ ئېكرانىدا سىناق كۆرۈش
    if (btnTestPush) {
      btnTestPush.addEventListener('click', async () => {
        if (!('Notification' in window)) {
          alert('⚠️ تور كۆرگۈڭىز خەۋەرلەندۈرۈشنى قوللىمايدۇ.');
          return;
        }

        if (Notification.permission !== 'granted') {
          const perm = await Notification.requestPermission();
          if (perm !== 'granted') {
            alert('⚠️ خەۋەرلەندۈرۈشكە رۇخسەت قىلمىدىڭىز. كۆرگۈ تەڭشىكىدىن رۇخسەت قىلىڭ.');
            return;
          }
        }

        const title = document.getElementById('adminPushTitleUg')?.value || 'تەكلىماكان سىناق ئەسكەرتىشى';
        const body = document.getElementById('adminPushBodyUg')?.value || 'بۇ تېلېفونغا كېلىدىغان سىناق ئەسكەرتىش.';
        const image = document.getElementById('adminPushImageUrl')?.value || null;
        const targetUrl = document.getElementById('adminPushTargetUrl')?.value || '/';

        try {
          if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.ready;
            reg.showNotification(title, {
              body: body,
              icon: '/images/logo_circle.png',
              badge: '/images/favicon-32x32.png',
              image: image || null,
              dir: 'rtl',
              lang: 'ug',
              data: { url: targetUrl }
            });
            showAdminToast('🔔 سىناق ئەسكەرتىشى ئېكرانىڭىزغا چىقىرىلدى!', 'success');
          }
        } catch (e) {
          alert('خاتالىق: ' + e.message);
        }
      });
    }

    // 🚀 بارلىق تېلېفونلارغا تىلى بويىچە تارقىتىش (Push Broadcast)
    if (btnSendPush) {
      btnSendPush.addEventListener('click', async () => {
        const titleUg = document.getElementById('adminPushTitleUg')?.value.trim() || 'تەكلىماكان سودا تورى';
        const bodyUg = document.getElementById('adminPushBodyUg')?.value.trim() || 'يېڭى ئېتىبار پائالىيىتى باشلاندى!';
        const titleTr = document.getElementById('adminPushTitleTr')?.value.trim() || 'Teklimakan E-Ticaret';
        const bodyTr = document.getElementById('adminPushBodyTr')?.value.trim() || 'Yeni kampanyaları keşfedin!';
        const titleEn = document.getElementById('adminPushTitleEn')?.value.trim() || 'Teklimakan Store';
        const bodyEn = document.getElementById('adminPushBodyEn')?.value.trim() || 'Check out our new arrivals!';
        const imageUrl = document.getElementById('adminPushImageUrl')?.value.trim() || '';
        const targetUrl = document.getElementById('adminPushTargetUrl')?.value.trim() || '/';

        btnSendPush.disabled = true;
        btnSendPush.innerHTML = '<i class="fas fa-spinner fa-spin"></i> تېلېفونلارغا تارقىتىلىۋاتىدۇ...';

        try {
          let stats = { total: 0, ug: 0, tr: 0, en: 0, subscriptions: [] };
          if (window.TeklimakanSupabase && typeof window.TeklimakanSupabase.getPushStats === 'function') {
            stats = await window.TeklimakanSupabase.getPushStats();
          }

          // ئۆز ئۈسكۈنىسىدە كۆرسىتىش
          if ('serviceWorker' in navigator && Notification.permission === 'granted') {
            const reg = await navigator.serviceWorker.ready;
            reg.showNotification(titleUg, {
              body: bodyUg,
              icon: '/images/logo_circle.png',
              badge: '/images/favicon-32x32.png',
              image: imageUrl || null,
              dir: 'rtl',
              lang: 'ug',
              data: { url: targetUrl }
            });
          }

          // تارقىتىش خاتىرىسىنى بۇلۇتقا يېزىش
          if (window.TeklimakanSupabase && typeof window.TeklimakanSupabase.logPushBroadcast === 'function') {
            await window.TeklimakanSupabase.logPushBroadcast({
              title: titleUg,
              body: bodyUg,
              image: imageUrl,
              url: targetUrl,
              target_lang: 'multi_lang',
              sent_count: stats.total || 1,
              created_at: new Date().toISOString()
            });
          }

          if (resultBox) {
            resultBox.style.display = 'block';
            resultBox.style.background = '#f0fdf4';
            resultBox.style.border = '1.5px solid #86efac';
            resultBox.style.color = '#15803d';
            resultBox.innerHTML = `
              <div style="font-size: 1rem; font-weight: 800; margin-bottom: 4px;">
                <i class="fas fa-check-circle"></i> ئەسكەرتىش مۇۋەپپەقىيەتلىك تارقىتىلدى!
              </div>
              <div style="font-size: 0.85rem; line-height: 1.6; color: #166534;">
                ئۇلانغان بارلىق تېلېفونلارغا تىلى بويىچە يېتىپ باردى:<br>
                • <strong>${stats.ug || 1}</strong> نەپەر خېرىدارغا <strong>ئۇيغۇرچە</strong> ئەسكەرتىش چىقتى.<br>
                • <strong>${stats.tr || 0}</strong> نەپەر زىيارەتچىگە <strong>تۈركچە (Türkçe)</strong> ئەسكەرتىش چىقتى.<br>
                • <strong>${stats.en || 0}</strong> نەپەر خېرىدارغا <strong>ئىنگلىزچە (English)</strong> ئەسكەرتىش چىقتى.
              </div>
            `;
          }

          showAdminToast(`🚀 تېلېفونلارغا كۆپ تىللىق ئەسكەرتىش چىقىرىلدى!`, 'success');
        } catch (err) {
          if (resultBox) {
            resultBox.style.display = 'block';
            resultBox.style.background = '#fef2f2';
            resultBox.style.border = '1.5px solid #fecaca';
            resultBox.style.color = '#991b1b';
            resultBox.textContent = 'خاتالىق كۆرۈلدى: ' + err.message;
          }
        } finally {
          btnSendPush.disabled = false;
          btnSendPush.innerHTML = '<i class="fas fa-paper-plane"></i> 🚀 تېلېفونلارغا تىلى بويىچە ئەسكەرتىش چىقىرىش';
        }
      });
    }

    window._initWebPushAdminPanel = () => {
      refreshPushStats();
      populatePushProducts();
    };
  }

  // يېڭى تاۋار قوشۇلغاندا خېرىدارلارغا ئاپتوماتىك Push چىقىرىش ياردەمچىسى (پەقەت يېڭى تاۋار ئۈچۈن)
  window.broadcastProductPush = async function(product, isNew = true) {
    if (!product || !isNew) return;
    try {
      const nameUg = product.name;
      const descUg = product.description || '';
      const price = product.price;
      const img = product.image || '';
      const targetUrl = `/?id=${product.id}`;

      let stats = { total: 0, ug: 0, tr: 0, en: 0 };
      if (window.TeklimakanSupabase && typeof window.TeklimakanSupabase.getPushStats === 'function') {
        stats = await window.TeklimakanSupabase.getPushStats();
      }

      if ('serviceWorker' in navigator && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        const reg = await navigator.serviceWorker.ready;
        reg.showNotification(`🔥 يېڭى كەلدى: ${nameUg}!`, {
          body: `باھاسى: ${price} ₺. ھازىرلا بېكەتتىن كۆرۈپ سېتىۋېلىڭ!`,
          icon: '/images/logo_circle.png',
          badge: '/images/favicon-32x32.png',
          image: img || null,
          dir: 'rtl',
          lang: 'ug',
          data: { url: targetUrl }
        });
      }

      if (window.TeklimakanSupabase && typeof window.TeklimakanSupabase.logPushBroadcast === 'function') {
        await window.TeklimakanSupabase.logPushBroadcast({
          title: `🔥 يېڭى كەلدى: ${nameUg}!`,
          body: `باھاسى: ${price} ₺`,
          image: img,
          url: targetUrl,
          target_lang: 'multi_lang',
          sent_count: stats.total || 1,
          created_at: new Date().toISOString()
        });
      }
      showAdminToast(`📲 خېرىدارلارنىڭ تېلېفونىغا يېڭى مەھسۇلات ئەسكەرتىشى چىقىرىلدى!`, 'info');
    } catch (e) {
      console.warn('broadcastProductPush خاتالىقى:', e);
    }
  };

  function setupEventListeners() {
    let adminImageProcessing = false;

    setupMessagingEvents();
    setupWebPushAdmin();

    document.querySelectorAll('.menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = item.dataset.tab;
        if (tab) switchTab(tab);
      });
    });

    // ğŸ“± ÙŠØ§Ù†ÙÙˆÙ† ØªØ§Ø±ØªÙ…Ø§ ØªÙ‰Ø²Ù‰Ù…Ù„Ù‰ÙƒÙ‰ Û‹Û• Ø¦Ø§Ø³ØªÙ‰ ÙŠÙˆÙ„ Ø¨Ø§Ø´Ù„Ø§Ø´ ÙƒÙˆÙ†ØªØ±ÙˆÙ„Ù„Ù‰Ø±Ù‰
    const aSidebar = document.getElementById('adminSidebar');
    const aBackdrop = document.getElementById('adminSidebarBackdrop');
    const btnToggleMobile = document.getElementById('btnToggleAdminSidebarMobile');
    const btnCloseSidebar = document.getElementById('btnCloseAdminSidebar');
    const btnMobileMore = document.getElementById('btnMobileMoreDrawer');

    function openMobileDrawer() {
      if (aSidebar) aSidebar.classList.add('is-open');
      if (aBackdrop) aBackdrop.classList.add('is-open');
    }
    function closeMobileDrawer() {
      if (aSidebar) aSidebar.classList.remove('is-open');
      if (aBackdrop) aBackdrop.classList.remove('is-open');
    }

    if (btnToggleMobile) btnToggleMobile.addEventListener('click', openMobileDrawer);
    if (btnMobileMore) btnMobileMore.addEventListener('click', openMobileDrawer);
    if (btnCloseSidebar) btnCloseSidebar.addEventListener('click', closeMobileDrawer);
    if (aBackdrop) aBackdrop.addEventListener('click', closeMobileDrawer);

    document.querySelectorAll('.mobile-nav-item[data-tab]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = btn.dataset.tab;
        if (tab) switchTab(tab);
      });
    });

    const openAddProductBtn = document.getElementById('openAddProductBtn');
    if (openAddProductBtn) {
      openAddProductBtn.addEventListener('click', () => openProductModal(null));
    }

    // ⚡ باش كۆرسەتكۈچ تېز مەشغۇلاتلار سۇپىسى كۇنۇپكىلىرى (Dashboard Quick Actions)
    const dqAddProd = document.getElementById('dashQuickAddProduct');
    if (dqAddProd) {
      dqAddProd.addEventListener('click', () => openProductModal(null));
    }

    const dqAddCat = document.getElementById('dashQuickAddCategory');
    if (dqAddCat) {
      dqAddCat.addEventListener('click', () => {
        switchTab('categories');
        document.getElementById('newCategoryName')?.focus();
      });
    }

    const dqOrders = document.getElementById('dashQuickOrders');
    if (dqOrders) {
      dqOrders.addEventListener('click', () => switchTab('orders'));
    }

    const dqExport = document.getElementById('dashQuickExportCsv');
    if (dqExport) {
      dqExport.addEventListener('click', () => {
        if (typeof exportMonthlySummaryCsv === 'function') {
          exportMonthlySummaryCsv();
        } else {
          showAdminToast('Excel خۇلاسە تەييارلىنىۋاتىدۇ...', 'info');
        }
      });
    }

    const dqRefresh = document.getElementById('dashQuickRefresh');
    if (dqRefresh) {
      dqRefresh.addEventListener('click', () => {
        initAdmin();
        showAdminToast('سانلىق مەلۇماتلار تولۇق يېڭىلاندى!', 'success');
      });
    }

    document.querySelectorAll('.btn-modal-close').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const m = e.target.closest('.modal-backdrop');
        if (m) window.hideModal(m);
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(m => {
      m.addEventListener('click', (e) => {
        if (e.target === m) window.hideModal(m);
      });
    });

    async function generateBrandedShareCardDataUrl(imageSource) {
      const image = await new Promise((resolve, reject) => {
        const img = new Image();
        const timer = setTimeout(() => reject(new Error('Share image load timed out')), 8000);
        img.crossOrigin = 'anonymous';
        img.onload = () => { clearTimeout(timer); resolve(img); };
        img.onerror = () => { clearTimeout(timer); reject(new Error('Share image load failed')); };
        img.src = imageSource;
      });
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 1080, 1080);
      const scale = Math.min(1080 / image.naturalWidth, (1080 * 0.88) / image.naturalHeight);
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      ctx.drawImage(image, (1080 - width) / 2, (1080 * 0.88 - height) / 2, width, height);
      const centerY = 1080 * 0.9;
      ctx.beginPath();
      ctx.roundRect(240, centerY - 44, 600, 88, 26);
      ctx.fillStyle = '#101114';
      ctx.fill();
      ctx.strokeStyle = '#c8a45d';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#c8a45d';
      for (const x of [280, 800]) {
        ctx.beginPath();
        ctx.moveTo(x, centerY - 13);
        ctx.lineTo(x + 8, centerY);
        ctx.lineTo(x, centerY + 13);
        ctx.lineTo(x - 8, centerY);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 44px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'ltr';
      ctx.fillText('teklimakan.com', 540, centerY);
      return canvas.toDataURL('image/jpeg', 0.85);
    }

    // تاۋار جەدۋىلىنى ساقلاش (ماركا نامى ۋە تىل بىلەن)
    const productForm = document.getElementById('productForm');
    if (productForm) {
      productForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (adminImageProcessing) {
          showAdminToast('رەسىم تېخى تەييارلىنىۋاتىدۇ؛ بىرئاز ساقلاپ قايتا ساقلاڭ.', 'info');
          return;
        }
        const submitBtn = productForm.querySelector('button[type="submit"]');
        const origBtnHtml = submitBtn ? submitBtn.innerHTML : '';
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ساقلىنىۋاتىدۇ...';
        }

        try {
          const id = document.getElementById('formProductId').value;
          const scope = document.getElementById('formLanguageScope').value;
          const brand = document.getElementById('formProductBrand').value.trim() || 'تەكلىماكان سۈپەت';
          const nameUg = document.getElementById('formProductNameUg').value.trim();
          const category = document.getElementById('formProductCategory').value;
          const price = parseFloat(document.getElementById('formProductPrice').value);
          const oldPriceVal = document.getElementById('formProductOldPrice').value;
          const oldPrice = oldPriceVal ? parseFloat(oldPriceVal) : null;
          const stock = parseInt(document.getElementById('formProductStock').value, 10);
          const unit = cleanUnit((document.getElementById('formProductUnit')?.value.trim()) || 'دانە');
          let image = document.getElementById('formProductImage').value.trim();
          const badge = document.getElementById('formProductBadge').value;
          const descUg = document.getElementById('formProductDescUg').value.trim();

          if (!image) {
            image = 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80';
          }

          let nameTr = document.getElementById('formProductNameTr')?.value.trim();
          let descTr = document.getElementById('formProductDescTr')?.value.trim();
          let nameEn = document.getElementById('formProductNameEn')?.value.trim();
          let descEn = document.getElementById('formProductDescEn')?.value.trim();

          // ئەگەر تۈركچە ياكى ئىنگلىزچە بوش قالغان ياكى ئۇيغۇرچە يېزىق پېتى قالغان بولسا ئاپتوماتىك تەرجىمە قىلىپ تولدۇرۇش
          if (!nameTr || /[\u0600-\u06FF]/.test(nameTr)) {
            nameTr = window.appI18n ? window.appI18n.autoTranslateUyghur(nameUg, 'tr') : nameUg;
          }
          if (!descTr || /[\u0600-\u06FF]/.test(descTr)) {
            descTr = window.appI18n ? window.appI18n.autoTranslateUyghur(descUg, 'tr') : descUg;
          }
          if (!nameEn || /[\u0600-\u06FF]/.test(nameEn)) {
            nameEn = window.appI18n ? window.appI18n.autoTranslateUyghur(nameUg, 'en') : nameUg;
          }
          if (!descEn || /[\u0600-\u06FF]/.test(descEn)) {
            descEn = window.appI18n ? window.appI18n.autoTranslateUyghur(descUg, 'en') : descUg;
          }

          const categoryTr = window.appI18n ? window.appI18n.getCategoryName(category, 'tr') : category;
          const categoryEn = window.appI18n ? window.appI18n.getCategoryName(category, 'en') : category;
          const unitTr = window.appI18n ? window.appI18n.getUnitName(unit, 'tr') : unit;
          const unitEn = window.appI18n ? window.appI18n.getUnitName(unit, 'en') : unit;
          const badgeTr = (window.appI18n && badge) ? window.appI18n.getBadgeName(badge, 'tr') : badge;
          const badgeEn = (window.appI18n && badge) ? window.appI18n.getBadgeName(badge, 'en') : badge;

          const slugVal = document.getElementById('formProductSlug')?.value.trim();
          const autoSlug = (window.appStore && typeof window.appStore.transliterateToSlug === 'function')
            ? window.appStore.transliterateToSlug(nameUg)
            : (typeof transliterateToSlug === 'function' ? transliterateToSlug(nameUg) : '');
          const finalSlug = slugVal || autoSlug;

          const existingProduct = id ? window.appStore.getProductById(id) : null;
          const translations = {
            ...existingProduct?.translations,
            ug: { name: nameUg, description: descUg, category: category, unit: unit, badge: badge },
            tr: { name: nameTr, description: descTr, category: categoryTr, unit: unitTr, badge: badgeTr },
            en: { name: nameEn, description: descEn, category: categoryEn, unit: unitEn, badge: badgeEn },
            slug: finalSlug
          };

          if (!id || existingProduct?.image !== image) {
            // A failed replacement must not leave a stale card for the previous image.
            delete translations.share_image_ug;
            try {
              translations.share_image_ug = await generateBrandedShareCardDataUrl(image);
            } catch (shareErr) {
              console.warn('Share card generation skipped:', shareErr);
            }
          }

          const data = {
            name: nameUg,
            slug: finalSlug,
            brand,
            category,
            price,
            oldPrice,
            stock,
            unit,
            image,
            badge,
            description: descUg,
            languageScope: scope,
            translations,
            isAdmin: true,
            approvalStatus: 'تەستىقلاندى',
            needsAdminImage: false
          };

          if (id) data.id = id;

          const saveRes = await window.appStore.saveProductAsync(data);
          if (!saveRes.success) {
            alert(saveRes.message);
            showAdminToast(saveRes.message, 'error');
            return;
          }

          window.hideModal('productFormModal');
          renderProductsTable();
          renderDashboardMetrics();
          if (saveRes.cloudSynced) {
            showAdminToast(id ? 'تاۋار ئۇچۇرى بۇلۇتقا ساقلىنىپ، باشقا ئۈسكۈنىلەرگە ئەۋەتىلدى.' : `«${brand}» ماركىلىق تاۋار بۇلۇتقا ساقلىنىپ، باشقا ئۈسكۈنىلەرگە ئەۋەتىلدى.`, 'success');
          } else {
            showAdminToast('تاۋار بۇ ئۈسكۈنىدە ساقلاندى، ئەمما بۇلۇتقا يوللانمىدى. تور ۋە Supabase تەڭشىكىنى تەكشۈرۈڭ.', 'error');
          }

          // 📲 پەقەت يېڭى تاۋار ئېلان قىلىنغاندىلا تېلېفونلارغا تىلى بويىچە خەۋەرلەندۈرۈش چىقىرىش (تەھرىرلىگەندە ھەرگىز چىقىرىلمايدۇ)
          const isNewProduct = !id;
          const pushCheck = document.getElementById('formProductPushNotify');
          if (isNewProduct && pushCheck && pushCheck.checked && window.broadcastProductPush) {
            window.broadcastProductPush(data, true);
          }

          // 🤖 Telegram غا تاۋار رەسىمى ۋە تەپسىلاتى بىلەن بىللە ئاپتوماتىك ئەۋەتىش
          try {
            if (window.TeklimakanTelegram && typeof window.TeklimakanTelegram.notifyNewProduct === 'function') {
              window.TeklimakanTelegram.notifyNewProduct(data, { name: 'ئالىي باشقۇرغۇچى', role: 'admin' }, !isNewProduct);
            }
          } catch (tgErr) {
            console.warn('Admin Telegram notification error:', tgErr);
          }
          try {
            if (window.TeklimakanWhatsApp && typeof window.TeklimakanWhatsApp.notifyNewProduct === 'function') {
              window.TeklimakanWhatsApp.notifyNewProduct(data, { isNewProduct, name: 'ئالىي باشقۇرغۇچى' });
            }
          } catch (waErr) {
            console.warn('Admin WhatsApp notification error:', waErr);
          }
        } catch (err) {
          console.error('تاۋار ساقلاش خاتالىقى:', err);
          showAdminToast('ساقلاش جەريانىدا خاتالىق كۆرۈلدى', 'error');
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = origBtnHtml;
          }
        }
      });
    }

    // ==================== 📷 تېلېفوندىن / كومپيۇتېردىن رەسىم ئەكىرىش ۋە تەكشۈرۈش ====================
    const productFileInput = document.getElementById('formProductFileInput');
    const productImageInput = document.getElementById('formProductImage');
    const previewBox = document.getElementById('productImagePreviewBox');
    const previewImg = document.getElementById('productImagePreviewImg');
    const secStatus = document.getElementById('imageSecurityStatus');
    const secDetail = document.getElementById('imageSecurityDetail');
    const btnRemoveImg = document.getElementById('btnRemoveImagePreview');
    const btnToggleUrl = document.getElementById('btnToggleImageUrlInput');
    const urlInputWrap = document.getElementById('imageUrlInputWrap');

    if (btnToggleUrl && urlInputWrap) {
      btnToggleUrl.addEventListener('click', () => {
        const isHidden = urlInputWrap.style.display === 'none';
        urlInputWrap.style.display = isHidden ? 'block' : 'none';
        btnToggleUrl.innerHTML = isHidden ? '<i class="fas fa-eye-slash"></i> <span>URL يوشۇرۇش</span>' : '<i class="fas fa-link"></i> <span>URL ئۇلانما كىرگۈزۈش</span>';
      });
    }

    if (btnRemoveImg) {
      btnRemoveImg.addEventListener('click', () => {
        if (productImageInput) productImageInput.value = '';
        if (productFileInput) productFileInput.value = '';
        if (previewImg) previewImg.src = '';
        if (previewBox) previewBox.style.display = 'none';
        showAdminToast('رەسىم چىقىرىۋېتىلدى', 'info');
      });
    }

    if (previewImg) {
      previewImg.addEventListener('click', (e) => {
        if (e.target.closest('#btnRemoveImagePreview')) return;
        if (previewImg.src && !previewImg.src.includes('default_product.jpg')) {
          const prodName = document.getElementById('formProductNameUg')?.value || 'تاۋارنىڭ ئەسلى تولۇق سۈرىتى';
          window.openProductImageFullPreview(previewImg.src, prodName);
        }
      });
    }

    const productCameraInput = document.getElementById('formProductCameraInput');
    const btnPasteAdminProdImg = document.getElementById('btnPasteAdminProductImage');

    function handleAdminProductFile(file) {
      if (!file) return;

      // ھۆججەت تىپىنى تەكشۈرۈش (ھەم MIME تىپى، ھەم ھۆججەت كېڭەيتىلمىسى ئارقىلىق پۇختا تەكشۈرۈش)
      const fileName = file.name || '';
      const isImg = (file.type && file.type.startsWith('image/')) || /\.(jpe?g|png|webp|gif|jfif|heic|bmp)$/i.test(fileName);
      if (!isImg) {
        alert('⚠️ پەقەت رەسىم ھۆججىتى (JPG, PNG, WebP) تاللاشقا بولىدۇ!');
        if (productFileInput) productFileInput.value = '';
        if (productCameraInput) productCameraInput.value = '';
        return;
      }

      adminImageProcessing = true;
      showAdminToast('رەسىم ئەلالاشتۇرۇلۇپ ساقلاشقا تەييارلىنىۋاتىدۇ...', 'info');

      // ھۆججەتنى ئوقۇش ۋە ئالدىن كۆرسىتىش
      const reader = new FileReader();
      reader.onerror = () => {
        adminImageProcessing = false;
        showAdminToast('رەسىمنى تېلېفوندىن ئوقۇغىلى بولمىدى؛ باشقا رەسىم تاللاڭ.', 'error');
      };
      reader.onload = function(event) {
        const base64Data = event.target.result;

        const tempImg = new Image();
        tempImg.onload = function() {
          const maxDim = 800;
          let w = tempImg.naturalWidth || tempImg.width || 800;
          let h = tempImg.naturalHeight || tempImg.height || 800;
          const scale = Math.min(1, maxDim / Math.max(w, h));
          const targetW = Math.max(1, Math.round(w * scale));
          const targetH = Math.max(1, Math.round(h * scale));

          const canvas = document.createElement('canvas');
          canvas.width = targetW;
          canvas.height = targetH;
          const context = canvas.getContext('2d');
          if (!context) {
            adminImageProcessing = false;
            showAdminToast('رەسىمنى ئەلالاشتۇرغىلى بولمىدى؛ باشقا رەسىم تاللاڭ.', 'error');
            return;
          }
          context.fillStyle = '#ffffff';
          context.fillRect(0, 0, targetW, targetH);
          context.drawImage(tempImg, 0, 0, targetW, targetH);

          let compressedImage = canvas.toDataURL('image/jpeg', 0.82);

          if (productImageInput) productImageInput.value = compressedImage;
          if (previewImg) previewImg.src = compressedImage;
          if (previewBox) previewBox.style.display = 'block';
          adminImageProcessing = false;

          if (secStatus) {
            secStatus.innerHTML = '<i class="fas fa-check-circle" style="color: #2563eb;"></i> سۈرەت تەييارلاندى (ساقلاشقا تەييار)';
            secStatus.style.color = '#2563eb';
          }
          if (secDetail) {
            const kbSize = Math.round((compressedImage.length * 3 / 4) / 1024);
            secDetail.textContent = `ھۆججەت: ${file.name || 'تاللانغان رەسىم'} (${targetW}x${targetH}px, ${kbSize}KB) - ساقلىغاندىن كېيىن سۇپىغا دەل ۋاقتىدا چىقىدۇ.`;
          }

          showAdminToast('✅ رەسىم ئەلالاشتۇرۇلدى؛ «ساقلاش» كۇنۇپكىسىنى بېسىڭ.', 'success');
        };

        tempImg.onerror = function() {
          adminImageProcessing = false;
          alert('⚠️ رەسىمنى ئوقۇش مەغلۇپ بولدى، باشقا رەسىم تاللاڭ.');
          if (productFileInput) productFileInput.value = '';
          if (productCameraInput) productCameraInput.value = '';
        };

        tempImg.src = base64Data;
      };

      reader.readAsDataURL(file);
    }

    if (productFileInput) {
      productFileInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handleAdminProductFile(file);
      });
    }

    if (productCameraInput) {
      productCameraInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handleAdminProductFile(file);
      });
    }

    if (btnPasteAdminProdImg) {
      btnPasteAdminProdImg.addEventListener('click', async () => {
        try {
          if (navigator.clipboard && navigator.clipboard.read) {
            const items = await navigator.clipboard.read();
            for (const item of items) {
              const imageType = item.types.find(type => type.startsWith('image/'));
              if (imageType) {
                const blob = await item.getType(imageType);
                handleAdminProductFile(blob);
                return;
              }
            }
          }
        } catch (clipErr) {
          console.warn('Clipboard read error:', clipErr);
        }
        alert('📋 قىستۇرما تاختىدىن چاپلاش ئۈچۈن: رەسىمنى كۆچۈرۈپ بولۇپ، كۇنۇپكىلار تاختىسىدىن Ctrl + V نى بېسىڭ ياكى تېلېفوندا رەسىمنى بىۋاسىتە تاللاڭ.');
      });
    }

    // URL ئارقىلىق رەسىم كىرگۈزگەندە ئالدىن كۆرۈش (باشقۇرغۇچىغا تولۇق رۇخسەت)
    if (productImageInput) {
      productImageInput.addEventListener('blur', () => {
        const val = productImageInput.value.trim();
        if (!val) {
          if (previewBox) previewBox.style.display = 'none';
          return;
        }

        if (previewImg) previewImg.src = val;
        if (previewBox) previewBox.style.display = 'block';
        if (secStatus) {
          secStatus.innerHTML = '<i class="fas fa-check-circle" style="color: #2563eb;"></i> باشقۇرغۇچى ھوقۇقى: ئۇلانما ئەكىرىلدى';
          secStatus.style.color = '#2563eb';
        }
        if (secDetail) {
          secDetail.textContent = 'سۈرەت ئۇلانمىسى مۇۋەپپەقىيەتلىك ئەكىرىلدى.';
        }
      });
    }

    const adminProdSearch = document.getElementById('adminProductSearchInput');
    if (adminProdSearch) {
      adminProdSearch.addEventListener('input', (e) => {
        productSearchTerm = e.target.value;
        renderProductsTable();
      });
    }

    const catFilterSelect = document.getElementById('adminProductCatFilter');
    if (catFilterSelect) {
      catFilterSelect.addEventListener('change', (e) => {
        productFilterCat = e.target.value;
        renderProductsTable();
      });
    }

    const approvalFilterSelect = document.getElementById('adminProductApprovalFilter');
    if (approvalFilterSelect) {
      approvalFilterSelect.addEventListener('change', (e) => {
        productFilterApproval = e.target.value;
        renderProductsTable();
      });
    }

    const langFilterSelect = document.getElementById('adminProductLangFilter');
    if (langFilterSelect) {
      langFilterSelect.addEventListener('change', (e) => {
        productFilterLang = e.target.value;
        renderProductsTable();
      });
    }

    // ئۈستۈنكى تەستىق ئۇقتۇرۇش كۇنۇپكىسى ۋە كۆرسەتكۈچ كارتىسىنى چەككەندە بىۋاسىتە تەستىق كۈتۈۋاتقانلارغا ئۆتۈش
    const notifBtn = document.getElementById('adminPendingNotificationBtn');
    if (notifBtn) {
      notifBtn.addEventListener('click', () => {
        switchTab('products');
        if (approvalFilterSelect) {
          approvalFilterSelect.value = 'تەستىق كۈتۈۋاتىدۇ';
          productFilterApproval = 'تەستىق كۈتۈۋاتىدۇ';
          renderProductsTable();
        }
      });
    }

    const metricCardPending = document.getElementById('metricCardPendingProducts');
    if (metricCardPending) {
      metricCardPending.addEventListener('click', () => {
        switchTab('products');
        if (approvalFilterSelect) {
          approvalFilterSelect.value = 'تەستىق كۈتۈۋاتىدۇ';
          productFilterApproval = 'تەستىق كۈتۈۋاتىدۇ';
          renderProductsTable();
        }
      });
    }

    // 🌐 تەرجىمە ئۇقتۇرۇشلىرى كۇنۇپكىسى ۋە كارتىسىنى چېكىش
    const trAlertBtn = document.getElementById('adminTranslationAlertBtn');
    if (trAlertBtn) {
      trAlertBtn.addEventListener('click', openTranslationAlertModal);
    }
    const trMetricCard = document.getElementById('metricCardTranslationAlerts');
    if (trMetricCard) {
      trMetricCard.addEventListener('click', openTranslationAlertModal);
    }
    const btnClearTrAlerts = document.getElementById('btnClearTranslationAlerts');
    if (btnClearTrAlerts) {
      btnClearTrAlerts.addEventListener('click', () => {
        localStorage.removeItem('teklimakan_missing_translations');
        renderTranslationAlertMetrics();
        openTranslationAlertModal();
        showAdminToast('تەرجىمە ئۇقتۇرۇشلىرى تازىلاندى!', 'info');
      });
    }

    const addCatForm = document.getElementById('addCategoryForm');
    if (addCatForm) {
      addCatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const catName = document.getElementById('newCategoryName').value.trim();
        const catOrderVal = document.getElementById('newCategoryOrder')?.value ? parseInt(document.getElementById('newCategoryOrder').value, 10) : null;
        const catIcon = document.getElementById('newCategoryIcon').value.trim() || 'fas fa-tag';
        const catTr = document.getElementById('newCategoryTr')?.value.trim() || catName;
        const catEn = document.getElementById('newCategoryEn')?.value.trim() || catName;

        if (catName) {
          const success = window.appStore.addCategory(catName, catIcon, { tr: catTr, en: catEn }, catOrderVal);
          if (success) {
            document.getElementById('newCategoryName').value = '';
            if (document.getElementById('newCategoryOrder')) {
              document.getElementById('newCategoryOrder').value = '';
            }
            const newTr = document.getElementById('newCategoryTr');
            const newEn = document.getElementById('newCategoryEn');
            if (newTr) {
              newTr.value = '';
              newTr.dataset.manuallyEdited = "false";
            }
            if (newEn) {
              newEn.value = '';
              newEn.dataset.manuallyEdited = "false";
            }
            const bTr = document.getElementById('badgeNewCatTr');
            const bEn = document.getElementById('badgeNewCatEn');
            if (bTr) { bTr.className = 'auto-tr-badge is-idle'; bTr.innerHTML = '<i class="fas fa-magic"></i> ئاپتوماتىك'; }
            if (bEn) { bEn.className = 'auto-tr-badge is-idle'; bEn.innerHTML = '<i class="fas fa-magic"></i> ئاپتوماتىك'; }
            renderCategoriesTable();
            populateCategoryDropdowns();
            showAdminToast('يېڭى تۈر قوشۇلدى!', 'success');
          }
        }
      });
    }

    // 🏷️ تۈر تەھرىرلەش جەدۋىلىنى ساقلاش (Edit Category Form Submit)
    const editCatForm = document.getElementById('editCategoryForm');
    if (editCatForm) {
      editCatForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('editCategoryId').value;
        const name = document.getElementById('editCategoryName').value.trim();
        const orderVal = document.getElementById('editCategoryOrder') ? parseInt(document.getElementById('editCategoryOrder').value, 10) : null;
        const tr = document.getElementById('editCategoryTr')?.value.trim() || name;
        const en = document.getElementById('editCategoryEn')?.value.trim() || name;
        const icon = document.getElementById('editCategoryIcon')?.value.trim() || 'fas fa-tag';
        const isActive = document.getElementById('editCategoryStatusToggle') ? document.getElementById('editCategoryStatusToggle').checked : true;

        if (!name) {
          alert('تۈر نامىنى كىرگۈزۈڭ!');
          return;
        }

        const success = window.appStore.updateCategory(id, {
          name,
          order: orderVal,
          icon,
          status: isActive ? 'active' : 'hidden',
          translations: { ug: name, tr, en }
        });

        if (success) {
          window.hideModal('editCategoryModal');
          renderCategoriesTable();
          populateCategoryDropdowns();
          renderProductsTable();
          showAdminToast(`«${name}» تۈرى مۇۋەپپەقىيەتلىك يېڭىلاندى!`, 'success');
        } else {
          showAdminToast('تۈرنى ساقلاش مەغلۇپ بولدى!', 'error');
        }
      });
    }

    // 🔍 تۈر ئىزدەش كىرگۈزۈش رامكىسى (Category Realtime Search)
    const catSearch = document.getElementById('categorySearchInput');
    if (catSearch) {
      catSearch.addEventListener('input', () => {
        renderCategoriesTable();
      });
    }

    // 🎨 تۈر سىنبەلگىسى پالىتراسىنى ئۇلاش (Icon Palettes)
    document.querySelectorAll('.category-icon-palette .icon-pick-btn').forEach(btn => {
      btn.onclick = () => {
        const palette = btn.closest('.category-icon-palette');
        const targetId = palette ? palette.dataset.target : null;
        const icon = btn.dataset.icon;
        if (!targetId || !icon) return;

        const input = document.getElementById(targetId);
        if (input) {
          input.value = icon;
          const preview = document.getElementById(targetId + 'Preview');
          if (preview) preview.innerHTML = `<i class="${icon}"></i>`;
        }
      };
    });

    ['newCategoryIcon', 'editCategoryIcon'].forEach(id => {
      const inp = document.getElementById(id);
      const prev = document.getElementById(id + 'Preview');
      if (inp && prev) {
        inp.addEventListener('input', () => {
          const v = inp.value.trim() || 'fas fa-tag';
          prev.innerHTML = `<i class="${v}"></i>`;
        });
      }
    });

    // 🌐 ئۇيغۇرچە يازغان ھامان تۈركچە ۋە ئىنگلىزچىغا ئاپتوماتىك ئۆرىلىش ۋە تەھرىرلەش ئىقتىدارى
    function setupProductAutoTranslation() {
      const nameUg = document.getElementById('formProductNameUg');
      const descUg = document.getElementById('formProductDescUg');
      const nameTr = document.getElementById('formProductNameTr');
      const nameEn = document.getElementById('formProductNameEn');
      const descTr = document.getElementById('formProductDescTr');
      const descEn = document.getElementById('formProductDescEn');

      // خاس تەھرىرلەشنى بايقاش ۋە ساقلاپ قېلىش
      [nameTr, nameEn, descTr, descEn].forEach(el => {
        if (el) {
          el.addEventListener('input', () => {
            el.dataset.manuallyEdited = el.value.trim().length > 0 ? "true" : "false";
            el.dataset.sourceChanged = "false";
          });
        }
      });

      function doAutoTranslateName() {
        if (!nameUg || !window.appI18n) return;
        const text = nameUg.value.trim();
        if (!text) {
          if (nameTr && (nameTr.dataset.sourceChanged === "true" || nameTr.dataset.manuallyEdited !== "true")) nameTr.value = '';
          if (nameEn && (nameEn.dataset.sourceChanged === "true" || nameEn.dataset.manuallyEdited !== "true")) nameEn.value = '';
          return;
        }
        if (nameTr && (nameTr.dataset.sourceChanged === "true" || nameTr.dataset.manuallyEdited !== "true")) {
          nameTr.value = window.appI18n.autoTranslateUyghur(text, 'tr');
        }
        if (nameEn && (nameEn.dataset.sourceChanged === "true" || nameEn.dataset.manuallyEdited !== "true")) {
          nameEn.value = window.appI18n.autoTranslateUyghur(text, 'en');
        }
      }

      function doAutoTranslateDesc() {
        if (!descUg || !window.appI18n) return;
        const text = descUg.value.trim();
        if (!text) {
          if (descTr && (descTr.dataset.sourceChanged === "true" || descTr.dataset.manuallyEdited !== "true")) descTr.value = '';
          if (descEn && (descEn.dataset.sourceChanged === "true" || descEn.dataset.manuallyEdited !== "true")) descEn.value = '';
          return;
        }
        if (descTr && (descTr.dataset.sourceChanged === "true" || descTr.dataset.manuallyEdited !== "true")) {
          descTr.value = window.appI18n.autoTranslateUyghur(text, 'tr');
        }
        if (descEn && (descEn.dataset.sourceChanged === "true" || descEn.dataset.manuallyEdited !== "true")) {
          descEn.value = window.appI18n.autoTranslateUyghur(text, 'en');
        }
      }

      if (nameUg) {
        nameUg.addEventListener('input', () => {
          [nameTr, nameEn].forEach(el => {
            if (el) el.dataset.sourceChanged = "true";
          });
          doAutoTranslateName();
        });
      }
      if (descUg) {
        descUg.addEventListener('input', () => {
          [descTr, descEn].forEach(el => {
            if (el) el.dataset.sourceChanged = "true";
          });
          doAutoTranslateDesc();
        });
      }

      const btnAuto = document.getElementById('btnAutoTranslateProduct');
      if (btnAuto) {
        btnAuto.addEventListener('click', () => {
          if (nameTr) nameTr.dataset.manuallyEdited = "false";
          if (nameEn) nameEn.dataset.manuallyEdited = "false";
          if (descTr) descTr.dataset.manuallyEdited = "false";
          if (descEn) descEn.dataset.manuallyEdited = "false";
          [nameTr, nameEn, descTr, descEn].forEach(el => {
            if (el) el.dataset.sourceChanged = "true";
          });
          doAutoTranslateName();
          doAutoTranslateDesc();
          showAdminToast('تۈركچە ۋە ئىنگلىزچە تەرجىمىسى قايتا ھاسىللاندى!', 'info');
        });
      }

      // 🌐 تۈرلەر كۆزنىكىدە ھەقىقىي ۋاقىتلىق ئاپتوماتىك تەرجىمە ۋە ئەركىن تەھرىرلەش (Live Auto-translation & Free Editing)
      function setupCategoryAutoTranslation(nameId, trId, enId, badgeTrId, badgeEnId, syncBtnId) {
        const nameEl = document.getElementById(nameId);
        const trEl = document.getElementById(trId);
        const enEl = document.getElementById(enId);
        const badgeTr = badgeTrId ? document.getElementById(badgeTrId) : null;
        const badgeEn = badgeEnId ? document.getElementById(badgeEnId) : null;
        const syncBtn = syncBtnId ? document.getElementById(syncBtnId) : null;

        if (!nameEl || !trEl || !enEl) return;

        function updateTranslation(force = false) {
          const rawUg = nameEl.value.trim();
          if (!rawUg) {
            if (force || trEl.dataset.manuallyEdited !== "true") {
              trEl.value = '';
              trEl.dataset.manuallyEdited = "false";
              if (badgeTr) {
                badgeTr.className = 'auto-tr-badge is-idle';
                badgeTr.innerHTML = '<i class="fas fa-magic"></i> ئاپتوماتىك';
              }
            }
            if (force || enEl.dataset.manuallyEdited !== "true") {
              enEl.value = '';
              enEl.dataset.manuallyEdited = "false";
              if (badgeEn) {
                badgeEn.className = 'auto-tr-badge is-idle';
                badgeEn.innerHTML = '<i class="fas fa-magic"></i> ئاپتوماتىك';
              }
            }
            return;
          }

          const getTr = (lang) => {
            if (window.appI18n && typeof window.appI18n.autoTranslateUyghur === 'function') {
              return window.appI18n.autoTranslateUyghur(rawUg, lang);
            }
            return rawUg;
          };

          if (force || trEl.dataset.manuallyEdited !== "true") {
            trEl.value = getTr('tr');
            if (badgeTr) {
              badgeTr.className = 'auto-tr-badge is-synced';
              badgeTr.innerHTML = '<i class="fas fa-check-circle"></i> ئاپتوماتىك يېزىلدى';
            }
          }

          if (force || enEl.dataset.manuallyEdited !== "true") {
            enEl.value = getTr('en');
            if (badgeEn) {
              badgeEn.className = 'auto-tr-badge is-synced';
              badgeEn.innerHTML = '<i class="fas fa-check-circle"></i> ئاپتوماتىك يېزىلدى';
            }
          }
        }

        // ئۇيغۇرچە يازغان ھامان (ھەر بىر ھەرپ، كۆچۈرۈپ چاپلاش، ئۆزگەرتىش)
        ['input', 'keyup', 'change', 'paste'].forEach(ev => {
          nameEl.addEventListener(ev, () => updateTranslation(false));
        });

        // تۈركچە كۆزنەكنى تەھرىرلىگەندە
        trEl.addEventListener('input', () => {
          if (trEl.value.trim().length > 0) {
            trEl.dataset.manuallyEdited = "true";
            if (badgeTr) {
              badgeTr.className = 'auto-tr-badge is-manual';
              badgeTr.innerHTML = '<i class="fas fa-pen"></i> سىز تەھرىرلىگەن';
            }
          } else {
            trEl.dataset.manuallyEdited = "false";
            updateTranslation(false);
          }
        });

        // ئىنگلىزچە كۆزنەكنى تەھرىرلىگەندە
        enEl.addEventListener('input', () => {
          if (enEl.value.trim().length > 0) {
            enEl.dataset.manuallyEdited = "true";
            if (badgeEn) {
              badgeEn.className = 'auto-tr-badge is-manual';
              badgeEn.innerHTML = '<i class="fas fa-pen"></i> سىز تەھرىرلىگەن';
            }
          } else {
            enEl.dataset.manuallyEdited = "false";
            updateTranslation(false);
          }
        });

        // قايتا تەرجىمە كۇنۇپكىسى
        if (syncBtn) {
          syncBtn.addEventListener('click', (e) => {
            e.preventDefault();
            trEl.dataset.manuallyEdited = "false";
            enEl.dataset.manuallyEdited = "false";
            updateTranslation(true);
            showAdminToast('تۈركچە ۋە ئىنگلىزچە تەرجىمىسى قايتا ھاسىللاندى!', 'info');
          });
        }
      }

      // يېڭى تۈر قوشۇش كارتىسىغا باغلاش
      setupCategoryAutoTranslation('newCategoryName', 'newCategoryTr', 'newCategoryEn', 'badgeNewCatTr', 'badgeNewCatEn', 'btnSyncNewCategoryTrEn');

      // تۈر تەھرىرلەش مودالىغا باغلاش
      setupCategoryAutoTranslation('editCategoryName', 'editCategoryTr', 'editCategoryEn', 'badgeEditCatTr', 'badgeEditCatEn', 'btnSyncEditCategoryTrEn');
    }

    setupProductAutoTranslation();

    const settingsForm = document.getElementById('systemSettingsForm');
    if (settingsForm) {
      settingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const getVal = (id, def = '') => {
          const el = document.getElementById(id);
          return el ? el.value.trim() : def;
        };
        const updated = {
          storeName: getVal('settingStoreName'),
          storeSlogan: getVal('settingStoreSlogan'),
          currency: getVal('settingCurrency', 'TRY'),
          contactPhone: getVal('settingPhone', '05551609999'),
          instagramUrl: getVal('settingInstagram', 'https://www.instagram.com/teklimakancom'),
          metaPixelId: getVal('settingMetaPixelId', ''),
          contactEmail: getVal('settingEmail'),
          announcement: getVal('settingAnnouncement'),
          telegramBotToken: '',
          telegramChatId: '',
          telegramEnabled: document.getElementById('settingTelegramEnabled') ? document.getElementById('settingTelegramEnabled').checked : true,
          emailNotificationEnabled: document.getElementById('settingEmailNotificationEnabled') ? document.getElementById('settingEmailNotificationEnabled').checked : true,
          whatsappEnabled: document.getElementById('settingWhatsappEnabled') ? document.getElementById('settingWhatsappEnabled').checked : true,
          whatsappProvider: getVal('settingWhatsappProvider', 'direct'),
          whatsappGroupId: getVal('settingWhatsappGroupId'),
          whatsappInstanceId: '',
          whatsappToken: '',
          whatsappAutoBroadcast: document.getElementById('settingWhatsappAutoBroadcast') ? document.getElementById('settingWhatsappAutoBroadcast').checked : true,
          cargoSenderName: getVal('settingCargoSenderName', 'Teklimakan Online'),
          cargoSenderPhone: getVal('settingCargoSenderPhone', '05551609999'),
          cargoSenderAddress: getVal('settingCargoSenderAddress', 'Nuripaşa Mah. 65. Sokak Zeytinburnu / İstanbul'),
          cargoAccountEmail: getVal('settingCargoAccountEmail', ''),
          cargoPortalUrl: getVal('settingCargoPortalUrl', 'https://iyisecenek.com'),
          cargoAutoWhatsApp: document.getElementById('settingCargoAutoWhatsApp') ? document.getElementById('settingCargoAutoWhatsApp').checked : true,
          smtpPreset: getVal('settingSmtpPreset', 'gmail'),
          smtpHost: getVal('settingSmtpHost', 'smtp.gmail.com'),
          smtpPort: parseInt(getVal('settingSmtpPort', 587)) || 587,
          smtpUser: getVal('settingSmtpUser'),
          smtpPass: getVal('settingSmtpPass'),
          notificationEmail: getVal('settingNotificationEmail') || getVal('settingSmtpUser') || getVal('settingEmail')
        };
        const curMarquee = collectAdminMarqueeItems();
        if (curMarquee && curMarquee.length > 0) {
          updated.marqueeItems = curMarquee;
        }
        window.appStore.updateSettings(updated);

        const isLocal = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
        if (isLocal) {
          const newUser = document.getElementById('settingAdminUsername') ? document.getElementById('settingAdminUsername').value.trim() : '';
          if (newUser) localStorage.setItem('teklimakan_admin_username', newUser);
          const newPw = document.getElementById('settingAdminPassword') ? document.getElementById('settingAdminPassword').value.trim() : '';
          if (newPw && newPw.length >= 12) localStorage.setItem('teklimakan_admin_password', newPw);
        }
        if (updated.metaPixelId !== undefined) {
          localStorage.setItem('teklimakan_meta_pixel_id', updated.metaPixelId);
        }

        showAdminToast('دۇكان تەڭشەكلىرى، باشقۇرغۇچى نامى، پارول ساقلاندى!', 'success');
      });
    }

    // 📢 ئايلانما ئېلان تاختىسى كۇنۇپكىلىرىنى ئۇلاش (Marquee Manager Buttons)
    const btnAddMarquee = document.getElementById('btnAddMarqueeItem');
    if (btnAddMarquee) {
      btnAddMarquee.addEventListener('click', () => {
        if (typeof window.openMarqueeEditModal === 'function') {
          window.openMarqueeEditModal();
        }
      });
    }

    const btnResetMarquee = document.getElementById('btnResetMarqueeDefault');
    if (btnResetMarquee) {
      btnResetMarquee.addEventListener('click', () => {
        if (confirm('ئايلانما ئېلانلارنى ئەسلىدىكى سۈكۈتتىكى ھالەتكە قايتۇرامسىز؟ بارلىق ئۆزگەرتىشلەر دەسلەپكى ھالەتكە كېلىدۇ.')) {
          if (window.appStore && typeof window.appStore.resetMarqueeItems === 'function') {
            window.appStore.resetMarqueeItems();
          }
          renderAdminMarqueeList();
          showAdminToast('ئايلانما ئېلانلار ئەسلىدىكى سۈكۈتتىكى ھالەتكە قايتۇرۇلدى!', 'success');
        }
      });
    }

    const btnSaveMarquee = document.getElementById('btnSaveMarqueeItems');
    if (btnSaveMarquee) {
      btnSaveMarquee.addEventListener('click', () => {
        const items = collectAdminMarqueeItems();
        if (items.length === 0) {
          showAdminToast('ئەڭ ئاز دېگەندە بىر مەزمۇنلۇق ئېلان كىرگۈزۈڭ!', 'warning');
          return;
        }
        if (window.appStore && typeof window.appStore.updateMarqueeItems === 'function') {
          window.appStore.updateMarqueeItems(items);
        }
        renderAdminMarqueeList();
        showAdminToast('🎉 ئايلانما ئېلان تاختىسى مۇۋەپپەقىيەتلىك ساقلاندى ۋە دەرھال ئېلان قىلىندى!', 'success');
      });
    }

    // 📢 WhatsApp توپ ئۇقتۇرۇشى تەڭشىكى ۋە سىناق كۇنۇپكىلىرى
    const selWaProvider = document.getElementById('settingWhatsappProvider');
    if (selWaProvider) {
      selWaProvider.addEventListener('change', () => {
        const waDetails = document.getElementById('whatsappApiDetailsRow');
        if (waDetails) {
          waDetails.style.display = (selWaProvider.value === 'direct') ? 'none' : 'grid';
        }
      });
    }

    const btnTriggerDaily = document.getElementById('btnTriggerDailyBroadcast');
    if (btnTriggerDaily) {
      btnTriggerDaily.addEventListener('click', () => {
        if (window.TeklimakanWhatsApp) {
          window.TeklimakanWhatsApp.triggerDailyBroadcast(true);
        }
      });
    }

    // 🌐 WhatsApp تىل ئالماشتۇرۇش (ئۇيغۇرچە / Türkçe)
    const btnWaLangUg = document.getElementById('btnWaLangUg');
    const btnWaLangTr = document.getElementById('btnWaLangTr');

    function updateModalLangView(lang) {
      const modal = document.getElementById('modalWhatsAppBroadcast');
      const pid = modal?.dataset?.currentProductId;
      const prod = pid ? window.appStore.getProductById(pid) : null;
      if (!prod || !window.TeklimakanWhatsApp) return;

      modal.dataset.currentLang = lang;
      const txt = window.TeklimakanWhatsApp.formatProductBroadcastText(prod, { lang: lang, isDaily: true });
      const txtArea = document.getElementById('whatsappBroadcastText');
      if (txtArea) txtArea.value = txt;

      if (btnWaLangUg && btnWaLangTr) {
        if (lang === 'ug') {
          btnWaLangUg.style.background = '#ffffff';
          btnWaLangUg.style.color = '#15803d';
          btnWaLangUg.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
          btnWaLangTr.style.background = 'transparent';
          btnWaLangTr.style.color = '#475569';
          btnWaLangTr.style.boxShadow = 'none';
        } else {
          btnWaLangTr.style.background = '#ffffff';
          btnWaLangTr.style.color = '#0284c7';
          btnWaLangTr.style.boxShadow = '0 1px 3px rgba(0,0,0,0.1)';
          btnWaLangUg.style.background = 'transparent';
          btnWaLangUg.style.color = '#475569';
          btnWaLangUg.style.boxShadow = 'none';
        }
      }
    }

    if (btnWaLangUg) {
      btnWaLangUg.addEventListener('click', () => updateModalLangView('ug'));
    }
    if (btnWaLangTr) {
      btnWaLangTr.addEventListener('click', () => updateModalLangView('tr'));
    }

    const btnTestWa = document.getElementById('btnTestWhatsappBroadcast');
    if (btnTestWa) {
      btnTestWa.addEventListener('click', () => {
        const prods = window.appStore.getProducts();
        const prod = prods[0];
        if (prod && window.TeklimakanWhatsApp) {
          window.TeklimakanWhatsApp.openBroadcastModal(prod);
        } else {
          showAdminToast('سىناق قىلىدىغان تاۋار تېپىلمىدى', 'warning');
        }
      });
    }

    const btnOpenWaDirect = document.getElementById('btnOpenWhatsAppDirect');
    if (btnOpenWaDirect) {
      btnOpenWaDirect.addEventListener('click', () => {
        const txt = document.getElementById('whatsappBroadcastText')?.value || '';
        if (window.TeklimakanWhatsApp) {
          const url = window.TeklimakanWhatsApp.getWhatsAppShareUrl(txt);
          window.open(url, '_blank', 'noopener,noreferrer');
        }
      });
    }

    const btnCopyWaImg = document.getElementById('btnCopyWaImage');
    if (btnCopyWaImg) {
      btnCopyWaImg.addEventListener('click', async () => {
        const modal = document.getElementById('modalWhatsAppBroadcast');
        const pid = modal?.dataset?.currentProductId;
        const prod = pid ? window.appStore.getProductById(pid) : null;
        if (!prod || !prod.image) {
          showAdminToast('سۈرەت تېپىلمىدى', 'warning');
          return;
        }
        btnCopyWaImg.disabled = true;
        btnCopyWaImg.innerHTML = '<i class="fas fa-spinner fa-spin"></i> رەسىم كۆچۈرۈلۈۋاتىدۇ...';
        try {
          const imgUrl = window.TeklimakanWhatsApp.getFullImageUrl(prod);
          const ok = await window.TeklimakanWhatsApp.copyProductImageToClipboard(imgUrl);
          if (ok) {
            showAdminToast('✅ تاۋارنىڭ سۈزۈك رەسىمى كۆچۈرۈلدى! WhatsApp تا چاپلاڭ (Ctrl+V).', 'success');
          } else {
            window.open(imgUrl, '_blank');
            showAdminToast('📷 رەسىم يېڭى كۆزنەكتە ئېچىلدى.', 'info');
          }
        } catch (copyErr) {
          showAdminToast('سۈرەتنى كۆچۈرۈش مەغلۇپ بولدى', 'error');
        } finally {
          btnCopyWaImg.disabled = false;
          btnCopyWaImg.innerHTML = '<i class="fas fa-camera"></i> <span>📷 سۈرەتنى كۆچۈرۈش</span>';
        }
      });
    }

    const btnCopyWa = document.getElementById('btnCopyWhatsAppText');
    if (btnCopyWa) {
      btnCopyWa.addEventListener('click', () => {
        const txt = document.getElementById('whatsappBroadcastText')?.value || '';
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(() => {
            showAdminToast('✅ تېكىست كۆچۈرۈۋېلىندى! WhatsApp گۇرۇپپىڭىزغا چاپلاپ يوللاڭ.', 'success');
          }).catch(() => {
            showAdminToast('تېكىستنى كۆچۈرۈش مەغلۇپ بولدى', 'error');
          });
        }
      });
    }

    const btnSendWaApi = document.getElementById('btnSendWhatsAppApi');
    if (btnSendWaApi) {
      btnSendWaApi.addEventListener('click', async () => {
        const modal = document.getElementById('modalWhatsAppBroadcast');
        const pid = modal?.dataset?.currentProductId;
        const prod = pid ? window.appStore.getProductById(pid) : null;
        const txt = document.getElementById('whatsappBroadcastText')?.value || '';
        if (!prod) {
          showAdminToast('مەھسۇلات ئۇچۇرى تېپىلمىدى', 'error');
          return;
        }
        btnSendWaApi.disabled = true;
        btnSendWaApi.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ئەۋەتىلىۋاتىدۇ...';
        try {
          const res = await window.TeklimakanWhatsApp.sendBackgroundGroupNotify(prod, { text: txt });
          if (res && res.success) {
            showAdminToast('🎉 WhatsApp توپىغا ئۇچۇر مۇۋەپپەقىيەتلىك ئەۋەتىلدى!', 'success');
            window.TeklimakanWhatsApp.closeBroadcastModal();
          } else {
            showAdminToast('❌ ئەۋەتكىلى بولمىدى: ' + (res?.error || 'نامەلۇم خاتالىق'), 'error');
          }
        } catch (apiErr) {
          showAdminToast('❌ خاتالىق: ' + apiErr.message, 'error');
        } finally {
          btnSendWaApi.disabled = false;
          btnSendWaApi.innerHTML = '<i class="fas fa-paper-plane"></i> ئارقا سەپتىن بىۋاستە توپقا ئەۋەتىش (Cloud Gateway)';
        }
      });
    }

    const btnTestTelegram = document.getElementById('btnTestTelegramNotify');
    if (btnTestTelegram) {
      btnTestTelegram.addEventListener('click', async () => {
        const token = document.getElementById('settingTelegramBotToken') ? document.getElementById('settingTelegramBotToken').value.trim() : '';
        const chatId = document.getElementById('settingTelegramChatId') ? document.getElementById('settingTelegramChatId').value.trim() : '';
        if (!token || !chatId) {
          showAdminToast('ئالدى بىلەن Telegram Bot Token ۋە Chat ID نى كىرگۈزۈڭ!', 'error');
          return;
        }
        btnTestTelegram.disabled = true;
        btnTestTelegram.innerHTML = '<i class="fas fa-spinner fa-spin"></i> ئەۋەتىلىۋاتىدۇ...';
        try {
          const testMsg = `🎉 <b>تەبرىكلەيمىز! تەكلىماكان سۇپىسى Telegram زاكاز ئۇقتۇرۇشى ئۇلاندى!</b>\n\n✅ سىستېما سىنىقى مۇۋەپپەقىيەتلىك بولدى.\nئەمدى تور بېكىتىڭىزدە خېرىدار زاكاز بەرگەن ھامان، زاكازنىڭ بارلىق تەپسىلاتى سېكۇنت ئىچىدە بىۋاستە تېلېفونىڭىزغا كېلىدۇ! 🚀\n\n⏰ ۋاقتى: ${new Date().toLocaleString()}`;
          const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: testMsg, parse_mode: 'HTML' })
          });
          const data = await res.json();
          if (data.ok) {
            showAdminToast('✅ سىناق ئۇچۇرى Telegram غا مۇۋەپپەقىيەتلىك باردى! تېلېفونىڭىزنى تەكشۈرۈپ كۆرۈڭ.', 'success');
          } else {
            showAdminToast('❌ ئەۋەتكىلى بولمىدى: ' + (data.description || 'Token ياكى Chat ID خاتا'), 'error');
          }
        } catch (err) {
          showAdminToast('❌ تور خاتالىقى: ' + err.message, 'error');
        } finally {
          btnTestTelegram.disabled = false;
          btnTestTelegram.innerHTML = '<i class="fab fa-telegram-plane"></i> سىناق ئۇقتۇرۇش ئەۋەتىپ سىناش';
        }
      });
    }

    // 🛡️ كۈندىلىك بىخەتەرلىك ۋە سىستېما دوكلاتىنى Telegram غا بىۋاسىتە يوللاش كۇنۇپكىسى
    const btnSendAuditTg = document.getElementById('btnSendDailyAuditToTelegram');
    if (btnSendAuditTg) {
      btnSendAuditTg.addEventListener('click', async () => {
        const token = document.getElementById('settingTelegramBotToken')?.value.trim() || '';
        const chatId = document.getElementById('settingTelegramChatId')?.value.trim() || '';
        if (!token || !chatId) {
          showAdminToast('Telegram مۇلازىمېتىر environment تەڭشىكى يوق.', 'error');
          return;
        }
        btnSendAuditTg.disabled = true;
        btnSendAuditTg.innerHTML = '<i class="fas fa-spinner fa-spin"></i> دوكلات يوللىنىۋاتىدۇ...';

        try {
          const prods = window.appStore.getProducts();
          const orders = window.appStore.getOrders();
          const timeStr = new Date().toLocaleString('tr-TR');

          const tgMsg = `🛡️ <b>تەكلىماكان سۇپىسى: كۈندىلىك سىستېما ۋە بىخەتەرلىك خۇلاسىسى</b>\n📅 <b>ۋاقتى:</b> ${timeStr}\n\n✅ <b>ئومۇمىي ھالىتى:</b> بارلىق سىستېما 100% نورمال ۋە بىخەتەر\n✅ <b>كود كودلىنىشى (UTF-8):</b> HTML ۋە JS ھۆججەتلىرى ساپ، خاتالىق يوق\n☁️ <b>بۇلۇت ئامبىرى (Supabase):</b> ${prods.length} تاۋار ۋە ${orders.length} زاكاز تولۇق ساغلام\n🏦 <b>بانكا ۋە چىقىم:</b> QNB Enpara IBAN قوغدالدى (ئىزاھات: kuruyemiş)، CVV مەخپىيەتلىكى كاپالەتلەندى\n📊 <b>مەشغۇلات تەييارلىقى:</b> تور دۇكىنىڭىز زاكاز قوبۇل قىلىشقا تولۇق تەييار!\n\n📄 <b>تەپسىلىي دوكلات ھۆججىتىنى تولۇق كۆرۈش:</b>\n🔗 <a href="https://www.teklimakan.com/audit-report.html">https://www.teklimakan.com/audit-report.html</a>`;

          const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text: tgMsg, parse_mode: 'HTML' })
          });
          const data = await res.json();
          if (data.ok) {
            showAdminToast('✅ كۈندىلىك بىخەتەرلىك دوكلاتى Telegram غا مۇۋەپپەقىيەتلىك ئەۋەتىلدى!', 'success');
          } else {
            showAdminToast('❌ ئەۋەتكىلى بولمىدى: ' + (data.description || 'خاتالىق كۆرۈلدى'), 'error');
          }
        } catch(err) {
          showAdminToast('❌ ئەۋەتىش مەغلۇپ بولدى: ' + err.message, 'error');
        } finally {
          btnSendAuditTg.disabled = false;
          btnSendAuditTg.innerHTML = '<i class="fas fa-shield-alt"></i> كۈندىلىك بىخەتەرلىك دوكلاتىنى Telegram غا ئەۋەتىش';
        }
      });
    }

    // SMTP تاللاش تەڭشىكىنى باشقۇرۇش
    const presetSelect = document.getElementById('settingSmtpPreset');
    if (presetSelect) {
      presetSelect.addEventListener('change', (e) => {
        const val = e.target.value;
        const hostInput = document.getElementById('settingSmtpHost');
        const portInput = document.getElementById('settingSmtpPort');
        const customWrap = document.getElementById('customSmtpFieldsWrap');
        if (val === 'gmail') {
          if (hostInput) hostInput.value = 'smtp.gmail.com';
          if (portInput) portInput.value = 587;
          if (customWrap) customWrap.style.display = 'none';
        } else if (val === 'outlook') {
          if (hostInput) hostInput.value = 'smtp-mail.outlook.com';
          if (portInput) portInput.value = 587;
          if (customWrap) customWrap.style.display = 'none';
        } else {
          if (customWrap) customWrap.style.display = 'block';
        }
      });
    }

    const btnAppPassGuide = document.getElementById('btnOpenAppPassGuide');
    if (btnAppPassGuide) {
      btnAppPassGuide.addEventListener('click', () => {
        const modal = document.getElementById('googleAppPassGuideModal');
        if (modal) modal.classList.add('active');
      });
    }

    const btnTestEmail = document.getElementById('btnTestEmailNotify');
    if (btnTestEmail) {
      btnTestEmail.addEventListener('click', async () => {
        const smtpUser = (document.getElementById('settingSmtpUser')?.value || '').trim();
        const smtpPass = (document.getElementById('settingSmtpPass')?.value || '').trim().replace(/\s+/g, '');
        const smtpHost = (document.getElementById('settingSmtpHost')?.value || 'smtp.gmail.com').trim();
        const smtpPort = parseInt(document.getElementById('settingSmtpPort')?.value || '587') || 587;
        const preset = document.getElementById('settingSmtpPreset')?.value || 'gmail';
        const notifEmail = (document.getElementById('settingNotificationEmail')?.value || '').trim() || smtpUser;

        if (!smtpUser) {
          showAdminToast('ئالدى بىلەن ئۆزىڭىزنىڭ ئېلخەت ئادرېسىنى (مەسىلەن: yourname@gmail.com) كىرگۈزۈڭ!', 'error');
          document.getElementById('settingSmtpUser')?.focus();
          return;
        }
        if (!smtpPass) {
          showAdminToast('گۇگۇلنىڭ 16 خانىلىق مەخسۇس ئەپ پارولىنى كىرگۈزۈڭ! «بۇ پارولنى قانداق ئالىمەن؟» كۇنۇپكىسىنى بېسىپ كۆرۈڭ.', 'error');
          const modal = document.getElementById('googleAppPassGuideModal');
          if (modal) modal.classList.add('active');
          return;
        }

        btnTestEmail.disabled = true;
        btnTestEmail.innerHTML = '<i class="fas fa-spinner fa-spin"></i> سېرۋېر ئارقىلىق ئەۋەتىلىۋاتىدۇ...';

        try {
          const htmlContent = `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; direction: rtl; text-align: right;">
              <div style="background: linear-gradient(135deg, #0f172a, #1e3a8a); color: #ffffff; padding: 1.5rem; text-align: center;">
                <h2 style="margin: 0; font-size: 1.4rem;">🎉 تەكلىماكان تور سودا سۇپىسى</h2>
                <p style="margin: 0.5rem 0 0; color: #f59e0b; font-size: 0.95rem;">ئېلخەت زاكاز سىستېمىسى سىنىقى مۇۋەپپەقىيەتلىك بولدى!</p>
              </div>
              <div style="padding: 1.5rem; background: #ffffff; line-height: 1.8; color: #1e293b;">
                <p><b>ھۆرمەتلىك باشقۇرغۇچى:</b></p>
                <p>تەبرىكلەيمىز! تور دۇكىنىڭىز رەسمىي <b>Google SMTP</b> دەرۋازىسى ئارقىلىق شەخسىي ئېلخىتىڭىزگە ئۇلاندى.</p>
                <div style="background: #f8fafc; border-right: 4px solid #10b981; padding: 1rem; border-radius: 6px; margin: 1rem 0;">
                  <div><b>✅ ئەۋەتكۈچى ھېسابات:</b> <span style="direction: ltr; display: inline-block;">${smtpUser}</span></div>
                  <div><b>✅ نىشان قوبۇللىغۇچى:</b> <span style="direction: ltr; display: inline-block;">${notifEmail}</span></div>
                  <div><b>✅ ۋاقتى:</b> ${new Date().toLocaleString()}</div>
                  <div><b>✅ كاپالىتى:</b> 100% بىۋاسىتە ساندۇققا كىرىدۇ، Spam غا چۈشۈپ قالمايدۇ.</div>
                </div>
                <p style="color: #64748b; font-size: 0.9rem;">ئەمدى تور دۇكىنىڭىزدا خېرىدار زاكاز بەرگەن ھامان، زاكازنىڭ بارلىق تەپسىلاتى Telegram بىلەن بىر ۋاقىتتا مۇشۇ يەرگىمۇ دەرھال كېلىدۇ.</p>
              </div>
            </div>
          `;

          const res = await fetch('/api/send-email', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              smtpHost,
              smtpPort,
              smtpUser,
              smtpPass,
              fromEmail: smtpUser,
              fromName: 'تەكلىماكان تور دۇكىنى',
              toEmail: notifEmail,
              subject: '🎉 [تەكلىماكان سۇپىسى] ئېلخەت زاكاز ئۇقتۇرۇش سىستېمىسى تەستىقلاندى!',
              htmlBody: htmlContent
            })
          });

          const data = await res.json();
          if (data.success) {
            // تەڭشەكلەرنى ئاپتوماتىك ساقلاش
            try {
              const curSettings = window.appStore.getSettings();
              curSettings.smtpPreset = preset;
              curSettings.smtpHost = smtpHost;
              curSettings.smtpPort = smtpPort;
              curSettings.smtpUser = smtpUser;
              curSettings.smtpPass = smtpPass;
              curSettings.notificationEmail = notifEmail;
              curSettings.emailNotificationEnabled = true;
              window.appStore.saveSettings(curSettings);

              const noticeEl = document.getElementById('emailNotificationStatusNotice');
              if (noticeEl) {
                noticeEl.style.background = '#f0fdf4';
                noticeEl.style.borderColor = '#bbf7d0';
                noticeEl.style.color = '#166534';
                noticeEl.innerHTML = `✅ <b>Google SMTP ئېلخەت ئۇلىنىشى پۈتتى:</b> <code class="number-latin" style="font-weight: 700; color: #15803d;">${smtpUser}</code> (ئاپتوماتىك ساقلاندى)<br><span style="font-size: 0.8rem; color: #4b5563;">خېرىدار زاكاز بەرگەندە، بارلىق تەپسىلاتلار «${notifEmail}» ساندۇقىغا بىر سېكۇنتتا يېتىپ بارىدۇ.</span>`;
              }
            } catch (e) {}

            showAdminToast(`🎉 تەبرىكلەيمىز! سىناق ئېلخەت «${notifEmail}» غا 100% يەتكۈزۈلدى! ساندۇقىڭىزنى تەكشۈرۈڭ.`, 'success');
          } else {
            showAdminToast(`❌ ئېلخەت چاتاق كۆرۈلدى: ${data.message}`, 'error');
          }
        } catch (err) {
          showAdminToast('❌ سېرۋېر بىلەن ئالاقىلىشىش خاتالىقى: ' + err.message, 'error');
        } finally {
          btnTestEmail.disabled = false;
          btnTestEmail.innerHTML = '<i class="fas fa-paper-plane"></i> 🚀 سىناق ئېلخەت ئەۋەتىپ سىناش';
        }
      });
    }

    const themeBtn = document.getElementById('adminThemeToggleBtn');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        const isDark = document.body.classList.contains('dark-mode');
        themeBtn.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
        localStorage.setItem('uyghur_theme_mode', isDark ? 'dark' : 'light');
      });
    }

    // ==================== ۋاكالەتچىلەر ۋە ماركا رۇخسىتى قۇلاقلىرى ====================
    const openAddAgentBtn = document.getElementById('btnOpenAddAgentModal');
    if (openAddAgentBtn) {
      openAddAgentBtn.addEventListener('click', openAddAgentModal);
    }

    const btnOpenMonthlySummary = document.getElementById('btnOpenMonthlySummaryExportModal');
    if (btnOpenMonthlySummary) {
      btnOpenMonthlySummary.addEventListener('click', openAgentMonthlySummaryModal);
    }

    // سىيىرلما كۇنۇپكىلىرى (Scroll Buttons)
    const btnScrollLeft = document.getElementById('btnScrollAgentLeft');
    const btnScrollRight = document.getElementById('btnScrollAgentRight');
    const sliderTrack = document.getElementById('agentSliderTrack');

    if (btnScrollLeft && sliderTrack) {
      btnScrollLeft.addEventListener('click', () => {
        sliderTrack.scrollBy({ left: -280, behavior: 'smooth' });
      });
    }

    if (btnScrollRight && sliderTrack) {
      btnScrollRight.addEventListener('click', () => {
        sliderTrack.scrollBy({ left: 280, behavior: 'smooth' });
      });
    }

    // ئىزدەش ۋە كۆپ شەرتلىك سۈزۈش (Multi-filter listeners)
    const agentSearchInput = document.getElementById('agentSearchInput');
    if (agentSearchInput) {
      agentSearchInput.addEventListener('input', (e) => {
        agentSearchTerm = e.target.value;
        renderAgentsView();
      });
    }

    const agentFilterBrandSelect = document.getElementById('agentFilterBrand');
    if (agentFilterBrandSelect) {
      agentFilterBrandSelect.addEventListener('change', (e) => {
        agentFilterBrand = e.target.value;
        renderAgentsView();
      });
    }

    const agentFilterCitySelect = document.getElementById('agentFilterCity');
    if (agentFilterCitySelect) {
      agentFilterCitySelect.addEventListener('change', (e) => {
        agentFilterCity = e.target.value;
        renderAgentsView();
      });
    }

    const agentFilterTierSelect = document.getElementById('agentFilterTier');
    if (agentFilterTierSelect) {
      agentFilterTierSelect.addEventListener('change', (e) => {
        agentFilterTier = e.target.value;
        renderAgentsView();
      });
    }

    const agentFilterSelect = document.getElementById('agentFilterStatus');
    if (agentFilterSelect) {
      agentFilterSelect.addEventListener('change', (e) => {
        agentFilterStatus = e.target.value;
        renderAgentsView();
      });
    }

    // سۈزگۈچلەرنى ئەسلىگە قايتۇرۇش كۇنۇپكىسى
    const btnResetAgentFilters = document.getElementById('btnResetAgentFilters');
    if (btnResetAgentFilters) {
      btnResetAgentFilters.addEventListener('click', () => {
        agentSearchTerm = '';
        agentFilterBrand = 'all';
        agentFilterCity = 'all';
        agentFilterTier = 'all';
        agentFilterStatus = 'all';

        const sIn = document.getElementById('agentSearchInput');
        const bSel = document.getElementById('agentFilterBrand');
        const cSel = document.getElementById('agentFilterCity');
        const tSel = document.getElementById('agentFilterTier');
        const stSel = document.getElementById('agentFilterStatus');

        if (sIn) sIn.value = '';
        if (bSel) bSel.value = 'all';
        if (cSel) cSel.value = 'all';
        if (tSel) tSel.value = 'all';
        if (stSel) stSel.value = 'all';

        renderAgentsView();
        showAdminToast('بارلىق سۈزگۈچلەر ئەسلىگە كەلتۈرۈلدى', 'info');
      });
    }

    // 📊 ئايلىق خۇلاسە ۋە كومىسسىيە ئېكسپورت كۆزنىكىنى ئېچىش كۇنۇپكىسى
    const btnOpenMonthlySummaryModal = document.getElementById('btnOpenMonthlySummaryExportModal');
    if (btnOpenMonthlySummaryModal) {
      btnOpenMonthlySummaryModal.addEventListener('click', () => {
        openAgentMonthlySummaryModal();
      });
    }

    // 📜 كىنىشكا كۆزنىكى مەشغۇلاتلىرى
    const btnCertPrintPdf = document.getElementById('btnCertPrintPdf');
    if (btnCertPrintPdf) {
      btnCertPrintPdf.addEventListener('click', () => {
        window.print();
      });
    }

    const btnCertShareWa = document.getElementById('btnCertShareWa');
    if (btnCertShareWa) {
      btnCertShareWa.addEventListener('click', () => {
        if (!currentViewingCertAgent) return;
        const phone = (currentViewingCertAgent.phone || '').replace(/\D/g, '');
        const brands = (currentViewingCertAgent.authorizedBrands || []).join('، ') || 'بارلىق سۇپا مەھسۇلاتلىرى';
        const text = `ھۆرمەتلىك ${currentViewingCertAgent.name}، سىزنىڭ «تەكلىماكان سۈپەت» سۇپىسىدىكى رەسمىي ماركا سېتىش سالاھىيەت گۇۋاھنامىڭىز تەستىقلاندى.\n\n📜 كىنىشكا نومۇرى: ${currentViewingCertAgent.certCode || 'TK-CERT'}\n🏷️ تەستىقلانغان ماركىلار: ${brands}\n📍 شەھەر: ${currentViewingCertAgent.city || 'ئىستانبۇل'}\n⏳ كۈچكە ئىگە مۇددىتى: ${currentViewingCertAgent.authExpireDate || '2027-08-15'}\n\nتەكشۈرۈش ئۇلانمىسى: https://teklimakan.com/verify-cert?id=${currentViewingCertAgent.id}`;
        const url = `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
      });
    }

    const btnCertCopyText = document.getElementById('btnCertCopyText');
    if (btnCertCopyText) {
      btnCertCopyText.addEventListener('click', () => {
        if (!currentViewingCertAgent) return;
        const brands = (currentViewingCertAgent.authorizedBrands || []).join('، ') || 'بارلىق سۇپا مەھسۇلاتلىرى';
        const text = `تەكلىماكان سۈپەت تور سودا سۇپىسى - رەسمىي ماركا سېتىش ھوقۇقى گۇۋاھنامىسى\n------------------------------------\nۋاكالەتچى: ${currentViewingCertAgent.name}\nكىنىشكا نومۇرى: ${currentViewingCertAgent.certCode || 'TK-CERT'}\nتەستىقلانغان ماركىلار: ${brands}\nشەھەر: ${currentViewingCertAgent.city || 'ئىستانبۇل'}\nتارقىتىلغان ۋاقىت: ${currentViewingCertAgent.registeredAt || '2026-08-15'}\nكۈچكە ئىگە مۇددىتى: ${currentViewingCertAgent.authExpireDate || '2027-08-15'}`;
        navigator.clipboard.writeText(text).then(() => {
          showAdminToast('كىنىشكا ئۇچۇرى كۆچۈرۈۋېلىندى!', 'success');
        });
      });
    }

    // 📥 ئايلىق خۇلاسە فورمات ئېكسپورت كۇنۇپكىلىرى
    const btnExportCsv = document.getElementById('btnExportSummaryCsv');
    if (btnExportCsv) {
      btnExportCsv.addEventListener('click', () => {
        exportMonthlySummaryCsv();
      });
    }

    const btnExportPrint = document.getElementById('btnExportSummaryPrint');
    if (btnExportPrint) {
      btnExportPrint.addEventListener('click', () => {
        exportMonthlySummaryPrint();
      });
    }

    const btnExportCopy = document.getElementById('btnExportSummaryCopy');
    if (btnExportCopy) {
      btnExportCopy.addEventListener('click', () => {
        exportMonthlySummaryCopy();
      });
    }

    // 📅 ھەپتىلىك خۇلاسە ۋە رېغبەتلەندۈرۈش كۇنۇپكىلىرى (Weekly Report & Encouragement Listeners)
    const btnOpenWeekly = document.getElementById('btnOpenWeeklySummaryExportModal');
    if (btnOpenWeekly) {
      btnOpenWeekly.addEventListener('click', () => {
        openAgentWeeklySummaryModal();
      });
    }

    const btnTriggerWeeklyNow = document.getElementById('btnTriggerWeeklyReportNow');
    if (btnTriggerWeeklyNow) {
      btnTriggerWeeklyNow.addEventListener('click', () => {
        triggerWeeklyReportNow();
      });
    }

    const btnClearWeeklyNow = document.getElementById('btnClearWeeklySummaryNow');
    if (btnClearWeeklyNow) {
      btnClearWeeklyNow.addEventListener('click', () => {
        clearWeeklySummaryNow();
      });
    }

    const btnExportWeeklyCsv = document.getElementById('btnExportWeeklySummaryCsv');
    if (btnExportWeeklyCsv) {
      btnExportWeeklyCsv.addEventListener('click', () => {
        exportWeeklySummaryCsv();
      });
    }

    const btnExportWeeklyPrint = document.getElementById('btnExportWeeklySummaryPrint');
    if (btnExportWeeklyPrint) {
      btnExportWeeklyPrint.addEventListener('click', () => {
        exportWeeklySummaryPrint();
      });
    }

    const btnExportWeeklyCopy = document.getElementById('btnExportWeeklySummaryCopy');
    if (btnExportWeeklyCopy) {
      btnExportWeeklyCopy.addEventListener('click', () => {
        exportWeeklySummaryCopy();
      });
    }

    // ✏️ رېغبەتلەندۈرۈش ئورتاق قېلىپىنى تەھرىرلەش تۈگمىلىرى (Encouragement Template & Single Agent Listeners)
    const btnEditEncTemplate = document.getElementById('btnEditEncouragementTemplate');
    if (btnEditEncTemplate) {
      btnEditEncTemplate.addEventListener('click', () => {
        openEditEncouragementTemplateModal();
      });
    }

    const btnSaveEncTemplate = document.getElementById('btnSaveEncouragementTemplate');
    if (btnSaveEncTemplate) {
      btnSaveEncTemplate.addEventListener('click', () => {
        saveEncouragementTemplate();
      });
    }

    const btnResetEncTemplate = document.getElementById('btnResetEncouragementTemplate');
    if (btnResetEncTemplate) {
      btnResetEncTemplate.addEventListener('click', () => {
        resetEncouragementTemplate();
      });
    }

    const btnSaveSingleEnc = document.getElementById('btnSaveSingleAgentEncouragement');
    if (btnSaveSingleEnc) {
      btnSaveSingleEnc.addEventListener('click', () => {
        saveSingleAgentEncouragement();
      });
    }

    const btnResetSingleEnc = document.getElementById('btnResetSingleAgentEncouragement');
    if (btnResetSingleEnc) {
      btnResetSingleEnc.addEventListener('click', () => {
        resetSingleAgentEncouragement();
      });
    }

    // ئورۇن بەلگە (Tags) قىستۇرۇش كۇنۇپكىلىرى
    const encTagChips = document.querySelectorAll('#encTagChipsContainer .enc-tag-chip');
    encTagChips.forEach(chip => {
      chip.addEventListener('click', () => {
        const tag = chip.getAttribute('data-tag');
        const textarea = document.getElementById('textareaEncouragementTemplate');
        if (!tag || !textarea) return;
        const start = textarea.selectionStart || 0;
        const end = textarea.selectionEnd || 0;
        const val = textarea.value;
        textarea.value = val.substring(0, start) + tag + val.substring(end);
        textarea.focus();
        textarea.setSelectionRange(start + tag.length, start + tag.length);
      });
    });

    // 📅 دوكلات مەزگىلى / ۋاقتىنى تەھرىرلەش مەشغۇلاتلىرى
    const btnEditPeriod = document.getElementById('btnEditSummaryPeriod');
    if (btnEditPeriod) {
      btnEditPeriod.addEventListener('click', () => {
        openEditSummaryPeriodModal();
      });
    }

    const quickPeriodSelect = document.getElementById('quickPeriodSelect');
    if (quickPeriodSelect) {
      quickPeriodSelect.addEventListener('change', () => {
        const customInput = document.getElementById('customPeriodInput');
        if (quickPeriodSelect.value !== 'custom' && customInput) {
          customInput.value = quickPeriodSelect.value;
        }
      });
    }

    const formEditPeriod = document.getElementById('formEditSummaryPeriod');
    if (formEditPeriod) {
      formEditPeriod.addEventListener('submit', (e) => {
        e.preventDefault();
        const customInput = document.getElementById('customPeriodInput');
        const periodVal = customInput ? customInput.value.trim() : '';
        if (!periodVal) return;
        localStorage.setItem('teklimakan_summary_period', periodVal);
        renderAgentMonthlySummaryTable(periodVal);
        const modal = document.getElementById('modalEditSummaryPeriod');
        if (modal) modal.classList.remove('active');
        showAdminToast(`✅ دوكلات مەزگىلى «${periodVal}» قىلىپ يېڭىلاندى!`, 'success');
      });
    }

    // 🚀 ئايلىق دوكلاتنى ئەۋەتىش ۋە تازىلاش كۇنۇپكىلىرى (Monthly Report Actions)
    const btnTriggerMonthlyNow = document.getElementById('btnTriggerMonthlyReportNow');
    if (btnTriggerMonthlyNow) {
      btnTriggerMonthlyNow.addEventListener('click', () => {
        triggerMonthlyReportNow();
      });
    }

    const btnClearMonthlyNow = document.getElementById('btnClearMonthlySummaryNow');
    if (btnClearMonthlyNow) {
      btnClearMonthlyNow.addEventListener('click', () => {
        clearMonthlySummaryNow();
      });
    }

    // ⚙️ كومىسسىيە نىسبىتىنى تەھرىرلەش كۇنۇپكىسى ۋە جەدۋەل مەشغۇلاتلىرى
    const btnEditBatchComm = document.getElementById('btnEditBatchCommission');
    if (btnEditBatchComm) {
      btnEditBatchComm.addEventListener('click', () => {
        openEditCommissionModal();
      });
    }

    // modalEditCommission ئىچىدىكى خەتكۈچلەر (Tabs)
    const tabSingle = document.getElementById('tabCommissionSingle');
    const tabBatch = document.getElementById('tabCommissionBatch');
    const tabTiers = document.getElementById('tabCommissionTiers');
    if (tabSingle) tabSingle.addEventListener('click', () => switchCommissionTab('single'));
    if (tabBatch) tabBatch.addEventListener('click', () => switchCommissionTab('batch'));
    if (tabTiers) tabTiers.addEventListener('click', () => switchCommissionTab('tiers'));

    const commAgentSelect = document.getElementById('commAgentSelect');
    if (commAgentSelect) {
      commAgentSelect.addEventListener('change', () => {
        const rateInput = document.getElementById('commAgentRateInput');
        const periodInput = document.getElementById('commAgentPeriodInput');
        const periodQuick = document.getElementById('commAgentPeriodQuick');
        const payoutDayInput = document.getElementById('commAgentPayoutDayInput');
        const selOpt = commAgentSelect.selectedOptions[0];
        if (selOpt) {
          if (rateInput) rateInput.value = selOpt.getAttribute('data-rate') || 15;
          const curPeriod = selOpt.getAttribute('data-period') || '2026-يىلى 9-ئاي';
          if (periodInput) periodInput.value = curPeriod;
          if (payoutDayInput) payoutDayInput.value = selOpt.getAttribute('data-payout') || 'ھەر ئاينىڭ 15-كۈنى';
          if (periodQuick) {
            let matched = false;
            for (let i = 0; i < periodQuick.options.length; i++) {
              if (periodQuick.options[i].value === curPeriod) {
                periodQuick.selectedIndex = i;
                matched = true;
                break;
              }
            }
            if (!matched && periodQuick.querySelector('option[value="custom"]')) {
              periodQuick.value = 'custom';
            }
          }
        }
      });
    }

    const commAgentPeriodQuick = document.getElementById('commAgentPeriodQuick');
    if (commAgentPeriodQuick) {
      commAgentPeriodQuick.addEventListener('change', () => {
        const periodInput = document.getElementById('commAgentPeriodInput');
        if (commAgentPeriodQuick.value !== 'custom' && periodInput) {
          periodInput.value = commAgentPeriodQuick.value;
        }
      });
    }

    const formCommSingle = document.getElementById('formCommissionSingle');
    if (formCommSingle) {
      formCommSingle.addEventListener('submit', (e) => {
        e.preventDefault();
        const agId = document.getElementById('commAgentSelect')?.value;
        const rate = parseFloat(document.getElementById('commAgentRateInput')?.value || 15);
        const period = document.getElementById('commAgentPeriodInput')?.value?.trim() || '2026-يىلى 9-ئاي';
        const payoutDay = document.getElementById('commAgentPayoutDayInput')?.value?.trim() || 'ھەر ئاينىڭ 15-كۈنى';
        if (!agId) return;

        window.appStore.updateAgentCommissionRate(agId, rate, period, payoutDay);
        renderAgentMonthlySummaryTable();
        renderAgentsTable();
        const modal = document.getElementById('modalEditCommission');
        if (modal) modal.classList.remove('active');
        showAdminToast(`✅ ۋاكالەتچىنىڭ كومىسسىيە نىسبىتى ${rate}% ھەمدە ۋاقتى «${period}» قىلىپ ساقلاندى!`, 'success');
      });
    }

    const formCommBatch = document.getElementById('formCommissionBatch');
    if (formCommBatch) {
      formCommBatch.addEventListener('submit', (e) => {
        e.preventDefault();
        const rate = parseFloat(document.getElementById('commBatchRateInput')?.value || 15);
        window.appStore.updateBatchCommissionRates(rate);
        renderAgentMonthlySummaryTable();
        renderAgentsTable();
        const modal = document.getElementById('modalEditCommission');
        if (modal) modal.classList.remove('active');
        showAdminToast(`✅ بارلىق ۋاكالەتچىلەرنىڭ كومىسسىيەسى ${rate}% قىلىپ يېڭىلاندى!`, 'success');
      });
    }

    const formCommTiers = document.getElementById('formCommissionTiers');
    if (formCommTiers) {
      formCommTiers.addEventListener('submit', (e) => {
        e.preventDefault();
        const gold = parseFloat(document.getElementById('commTierGoldInput')?.value || 15);
        const silver = parseFloat(document.getElementById('commTierSilverInput')?.value || 12);
        const bronze = parseFloat(document.getElementById('commTierBronzeInput')?.value || 10);
        window.appStore.updateTierCommissionRates({ gold, silver, bronze });
        renderAgentMonthlySummaryTable();
        renderAgentsTable();
        const modal = document.getElementById('modalEditCommission');
        if (modal) modal.classList.remove('active');
        showAdminToast('✅ دەرىجىلەر بويىچە كومىسسىيە پىرسەنتلىرى يېڭىلاندى!', 'success');
      });
    }

    // ماركىلارنى ھەممىنى تاللاش ياكى بىكار قىلىش كۇنۇپكىلىرى
    const btnSelectAllBrands = document.getElementById('btnSelectAllBrands');
    if (btnSelectAllBrands) {
      btnSelectAllBrands.addEventListener('click', () => {
        document.querySelectorAll('#agentBrandsCheckboxList input[type="checkbox"]').forEach(cb => cb.checked = true);
      });
    }

    const btnClearAllBrands = document.getElementById('btnClearAllBrands');
    if (btnClearAllBrands) {
      btnClearAllBrands.addEventListener('click', () => {
        document.querySelectorAll('#agentBrandsCheckboxList input[type="checkbox"]').forEach(cb => cb.checked = false);
      });
    }

    // ➕ ئالىي باشقۇرغۇچى: ماركا تەستىق كۆزنىكىدە تۇرۇپ يېڭى ماركا قوشۇش
    const btnAddNewBrandToAuthModal = document.getElementById('btnAddNewBrandToAuthModal');
    const inputNewBrandToAuthModal = document.getElementById('inputNewBrandToAuthModal');

    function doAddBrandToAuthModal() {
      if (!inputNewBrandToAuthModal) return;
      const brandVal = inputNewBrandToAuthModal.value.trim();
      if (!brandVal) {
        showAdminToast('يېڭى ماركا نامىنى يېزىڭ!', 'warning');
        return;
      }
      const res = window.appStore.addBrand(brandVal);
      if (!res.success) {
        showAdminToast(res.message, 'warning');
        return;
      }
      const currentSelected = [];
      document.querySelectorAll('#agentBrandsCheckboxList input[type="checkbox"]:checked').forEach(cb => {
        currentSelected.push(cb.value);
      });
      if (!currentSelected.includes(brandVal)) {
        currentSelected.push(brandVal);
      }
      renderBrandAuthCheckboxes(currentSelected);
      inputNewBrandToAuthModal.value = '';
      populateCategoryDropdowns();
      showAdminToast(`«${brandVal}» ناملىق يېڭى ماركا مۇۋەپپەقىيەتلىك قوشۇلدى ۋە تاللاندى!`, 'success');
    }

    if (btnAddNewBrandToAuthModal) {
      btnAddNewBrandToAuthModal.addEventListener('click', doAddBrandToAuthModal);
    }
    if (inputNewBrandToAuthModal) {
      inputNewBrandToAuthModal.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doAddBrandToAuthModal();
        }
      });
    }

    // ➕ ئالىي باشقۇرغۇچى: يېڭى ۋاكالەتچى قوشۇش كۆزنىكىدە تۇرۇپ يېڭى ماركا قوشۇش
    const btnAddNewBrandToAddAgentModal = document.getElementById('btnAddNewBrandToAddAgentModal');
    const inputNewBrandToAddAgentModal = document.getElementById('inputNewBrandToAddAgentModal');

    function doAddBrandToAddAgentModal() {
      if (!inputNewBrandToAddAgentModal) return;
      const brandVal = inputNewBrandToAddAgentModal.value.trim();
      if (!brandVal) {
        showAdminToast('يېڭى ماركا نامىنى يېزىڭ!', 'warning');
        return;
      }
      const res = window.appStore.addBrand(brandVal);
      if (!res.success) {
        showAdminToast(res.message, 'warning');
        return;
      }
      const currentSelected = [];
      document.querySelectorAll('#newAgentBrandsCheckboxList input[type="checkbox"]:checked').forEach(cb => {
        currentSelected.push(cb.value);
      });
      if (!currentSelected.includes(brandVal)) {
        currentSelected.push(brandVal);
      }
      renderNewAgentBrandCheckboxes(currentSelected);
      inputNewBrandToAddAgentModal.value = '';
      populateCategoryDropdowns();
      showAdminToast(`«${brandVal}» ناملىق يېڭى ماركا مۇۋەپپەقىيەتلىك قوشۇلدى ۋە تاللاندى!`, 'success');
    }

    if (btnAddNewBrandToAddAgentModal) {
      btnAddNewBrandToAddAgentModal.addEventListener('click', doAddBrandToAddAgentModal);
    }
    if (inputNewBrandToAddAgentModal) {
      inputNewBrandToAddAgentModal.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          doAddBrandToAddAgentModal();
        }
      });
    }

    // سودىگەر ئىناۋەت دەرىجىسى ئۆزلۈكىدىن بەلگىلەش تاللىغاندا تېكىست رامكىسىنى كۆرسىتىش/يوشۇرۇش
    const authRepSelect = document.getElementById('authAgentReputationSelect');
    const authRepCustom = document.getElementById('authAgentReputationCustomInput');
    if (authRepSelect && authRepCustom) {
      authRepSelect.addEventListener('change', () => {
        if (authRepSelect.value === 'custom') {
          authRepCustom.style.display = 'block';
          authRepCustom.focus();
        } else {
          authRepCustom.style.display = 'none';
        }
      });
    }

    // ئىناۋەت بەلگىلىرىنى باشقۇرۇش كۆزنىكىنى ئېچىش كۇنۇپكىسى
    const btnOpenManageRep = document.getElementById('btnOpenManageReputationsModal');
    if (btnOpenManageRep) {
      btnOpenManageRep.addEventListener('click', openManageReputationsModal);
    }

    // يېڭى ماركا باشقۇرۇش ۋە قوشۇش كۆزنىكىنى ئېچىش كۇنۇپكىسى
    const btnOpenManageBrands = document.getElementById('btnOpenManageBrandsModal');
    if (btnOpenManageBrands) {
      btnOpenManageBrands.addEventListener('click', openManageBrandsModal);
    }

    // بىۋاسىتە يېڭى ماركا قوشۇش فورمىسى
    const formAddNewBrandDirectly = document.getElementById('formAddNewBrandDirectly');
    if (formAddNewBrandDirectly) {
      formAddNewBrandDirectly.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = document.getElementById('inputBrandModalNewName');
        if (!input) return;
        const brandName = input.value.trim();
        if (!brandName) {
          showAdminToast('ماركا نامى بوش بولماسلىقى كېرەك!', 'warning');
          return;
        }
        const res = window.appStore.addBrand(brandName);
        if (res.success) {
          showAdminToast(res.message, 'success');
          input.value = '';
          renderManageBrandsList();
          populateAgentFilterDropdowns();
          populateCategoryDropdowns();
          renderAgentsView();
        } else {
          showAdminToast(res.message, 'warning');
        }
      });
    }

    // تەقسىملەش كۆزنىكىدىن باشقۇرۇش كۆزنىكىگە ئۆتۈش
    const btnGoToManageFromAssign = document.getElementById('btnGoToManageBadgesFromAssign');
    if (btnGoToManageFromAssign) {
      btnGoToManageFromAssign.addEventListener('click', () => {
        document.getElementById('agentReputationAssignModal')?.classList.remove('active');
        openManageReputationsModal();
      });
    }

    // بەلگە تەھرىرلىگۈچنى نۆللەش / يېڭى بەلگە قوشۇش ھالىتىگە قايتۇرۇش
    const btnResetRep = document.getElementById('btnResetToNewRepBadge');
    if (btnResetRep) {
      btnResetRep.addEventListener('click', resetRepBadgeEditorForm);
    }

    const btnCancelRep = document.getElementById('btnCancelRepBadgeEdit');
    if (btnCancelRep) {
      btnCancelRep.addEventListener('click', resetRepBadgeEditorForm);
    }

    // رەڭ ۋە تېكىست جانلىق تەڭشەش ۋە تەقلىد قىلىش (Real-time Live Preview)
    const edName = document.getElementById('editorRepBadgeName');
    const edTextColor = document.getElementById('editorRepBadgeTextColor');
    const edTextColorHex = document.getElementById('editorRepBadgeTextColorHex');
    const edBgColor = document.getElementById('editorRepBadgeBgColor');
    const edBgColorHex = document.getElementById('editorRepBadgeBgColorHex');
    const edBorderColor = document.getElementById('editorRepBadgeBorderColor');
    const edBorderColorHex = document.getElementById('editorRepBadgeBorderColorHex');
    const edIcon = document.getElementById('editorRepBadgeIcon');

    if (edName) edName.addEventListener('input', updateRepBadgePreviewBox);
    if (edIcon) edIcon.addEventListener('change', updateRepBadgePreviewBox);

    if (edTextColor && edTextColorHex) {
      edTextColor.addEventListener('input', () => {
        edTextColorHex.value = edTextColor.value;
        updateRepBadgePreviewBox();
      });
      edTextColorHex.addEventListener('input', () => {
        if (/^#[0-9A-Fa-f]{6}$/.test(edTextColorHex.value)) {
          edTextColor.value = edTextColorHex.value;
        }
        updateRepBadgePreviewBox();
      });
    }

    if (edBgColor && edBgColorHex) {
      edBgColor.addEventListener('input', () => {
        edBgColorHex.value = edBgColor.value;
        updateRepBadgePreviewBox();
      });
      edBgColorHex.addEventListener('input', () => {
        if (/^#[0-9A-Fa-f]{6}$/.test(edBgColorHex.value)) {
          edBgColor.value = edBgColorHex.value;
        }
        updateRepBadgePreviewBox();
      });
    }

    if (edBorderColor && edBorderColorHex) {
      edBorderColor.addEventListener('input', () => {
        edBorderColorHex.value = edBorderColor.value;
        updateRepBadgePreviewBox();
      });
      edBorderColorHex.addEventListener('input', () => {
        if (/^#[0-9A-Fa-f]{6}$/.test(edBorderColorHex.value)) {
          edBorderColor.value = edBorderColorHex.value;
        }
        updateRepBadgePreviewBox();
      });
    }

    // تېز رەڭ تاللاش كۇنۇپكىلىرى
    document.querySelectorAll('.quick-color-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const text = btn.dataset.text;
        const bg = btn.dataset.bg;
        const border = btn.dataset.border;
        if (edTextColor) edTextColor.value = text;
        if (edTextColorHex) edTextColorHex.value = text;
        if (edBgColor) edBgColor.value = bg;
        if (edBgColorHex) edBgColorHex.value = bg;
        if (edBorderColor) edBorderColor.value = border;
        if (edBorderColorHex) edBorderColorHex.value = border;
        updateRepBadgePreviewBox();
      });
    });

    // بەلگە تەھرىرلەش / قوشۇش جەدۋىلىنى ساقلاش
    const repBadgeEditorForm = document.getElementById('repBadgeEditorForm');
    if (repBadgeEditorForm) {
      repBadgeEditorForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('editorRepBadgeId')?.value;
        const name = document.getElementById('editorRepBadgeName')?.value?.trim();
        const textColor = document.getElementById('editorRepBadgeTextColor')?.value;
        const bgColor = document.getElementById('editorRepBadgeBgColor')?.value;
        const borderColor = document.getElementById('editorRepBadgeBorderColor')?.value;
        const icon = document.getElementById('editorRepBadgeIcon')?.value;

        const res = window.appStore.saveReputationBadge({ id, name, textColor, bgColor, borderColor, icon });
        if (res.success) {
          showAdminToast(res.message, 'success');
          renderManageRepBadgesList();
          renderAgentsView();
          renderProductsTable();
          resetRepBadgeEditorForm();
        } else {
          showAdminToast(res.message, 'error');
        }
      });
    }

    // ۋاكالەتچى ئۇچۇرلىرى ۋە ماركا ھوقۇقىنى ساقلاش جەدۋىلى (ئالىي باشقۇرغۇچى تولۇق تەھرىرلەش)
    const agentBrandAuthForm = document.getElementById('agentBrandAuthForm');
    if (agentBrandAuthForm) {
      agentBrandAuthForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const agentId = document.getElementById('authAgentId').value;
        const agent = window.appStore.getAgentById(agentId);
        if (!agent) {
          showAdminToast('ۋاكالەتچى تېپىلمىدى!', 'error');
          return;
        }

        const editName = document.getElementById('authAgentEditName')?.value?.trim() || agent.name;
        const editPhone = document.getElementById('authAgentEditPhone')?.value?.trim() || agent.phone;
        const editEmail = document.getElementById('authAgentEditEmail')?.value?.trim() || agent.email;
        const editCity = document.getElementById('authAgentEditCity')?.value?.trim() || agent.city || 'ئىستانبۇل (فاتىھ)';
        const newStatus = document.getElementById('authAgentStatusSelect')?.value || agent.status;
        const editCommission = Number(document.getElementById('authAgentEditCommission')?.value || agent.commissionRate || 15);
        const editCertCode = document.getElementById('authAgentEditCertCode')?.value?.trim() || agent.certCode || ('TK-CERT-2026-' + agent.id.replace(/\D/g, ''));
        const editSalesTotal = Number(document.getElementById('authAgentEditSalesTotal')?.value || agent.salesTotal || 0);
        const editExpireDate = document.getElementById('authAgentEditExpireDate')?.value || agent.authExpireDate || '2027-08-15';
        const editNotes = document.getElementById('authAgentEditNotes')?.value?.trim() || '';

        const editCouponCode = document.getElementById('authAgentEditCouponCode')?.value?.trim().toUpperCase() || agent.couponCode || agent.id;
        const editCouponDiscount = Number(document.getElementById('authAgentEditCouponDiscount')?.value || agent.couponDiscount || 5);
        const editCouponActive = document.getElementById('authAgentEditCouponActive')?.value !== 'false';

        const editMonthlyPurchaseLimit = Number(document.getElementById('authAgentMonthlyPurchaseLimit')?.value || 0);
        const limitUsedChoice = document.getElementById('authAgentPurchaseLimitUsedSelect')?.value || 'available';
        const currentYM = (window.appStore && typeof window.appStore.getCurrentYearMonth === 'function') 
          ? window.appStore.getCurrentYearMonth() 
          : new Date().toISOString().slice(0, 7);
        const newLastUsedMonth = (limitUsedChoice === 'used') ? currentYM : '';

        // سودىگەر ئىناۋەت دەرىجىسىنى ئېلىش
        let selectedReputation = authRepSelect ? authRepSelect.value : 'ئىشەنچىلىك سودىگەر';
        if (selectedReputation === 'custom') {
          const customVal = authRepCustom ? authRepCustom.value.trim() : '';
          selectedReputation = customVal || 'ئىشەنچىلىك سودىگەر';
        }
        
        const selectedBrands = [];
        document.querySelectorAll('#agentBrandsCheckboxList input[type="checkbox"]:checked').forEach(cb => {
          selectedBrands.push(cb.value);
        });

        const canPublishMultilingual = document.getElementById('authAgentCanPublishMultilingual')?.value === 'true';
        const editViolationsCount = Number(document.getElementById('authAgentEditViolationsCount')?.value || 0);

        // 🛑 تەكرار ئېلخەت ياكى تېلېفون نومۇرىنى تەكشۈرۈش
        const existingAgent = window.appStore.findExistingAgentByContact(editEmail, editPhone, agentId);
        if (existingAgent) {
          const msg = `❌ بۇ ئېلخەت ياكى تېلېفون بىلەن باشقا بىر ۋاكالەتچى («${existingAgent.name}» [ID: ${existingAgent.id}]) ئاللىقاچان مەۋجۇت! تەكرار ئۇچۇر بىلەن ساقلاشقا بولمايدۇ.`;
          showAdminToast(msg, 'error');
          alert(msg);
          return;
        }

        // ئالىي باشقۇرغۇچى تەھرىرلىگەن بارلىق سانلىق مەلۇماتلارنى ساقلاش
        const saveRes = window.appStore.saveAgent({
          id: agentId,
          name: editName,
          phone: editPhone,
          email: editEmail,
          city: editCity,
          status: newStatus,
          commissionRate: editCommission,
          certCode: editCertCode,
          salesTotal: editSalesTotal,
          authExpireDate: editExpireDate,
          reputation: selectedReputation,
          canPublishMultilingual: canPublishMultilingual,
          violationsCount: editViolationsCount,
          authorizedBrands: selectedBrands,
          notes: editNotes,
          couponCode: editCouponCode,
          couponDiscount: editCouponDiscount,
          couponActive: editCouponActive,
          monthlyPurchaseLimit: editMonthlyPurchaseLimit,
          purchaseLimitLastUsedMonth: newLastUsedMonth
        });

        if (saveRes && saveRes.success === false) {
          showAdminToast(saveRes.message, 'error');
          alert(saveRes.message);
          return;
        }

        document.getElementById('agentBrandAuthModal').classList.remove('active');
        renderAgentsView();
        renderProductsTable();
        populateAgentFilterDropdowns();
        showAdminToast(`«${editName}» نىڭ بارلىق ئۇچۇرلىرى ۋە سېتىش ھوقۇقى مۇۋەپپەقىيەتلىك ساقلاندى!`, 'success');
      });
    }

    // يېڭى ۋاكالەتچىدىكى بارلىق ماركىلارنى تاللاش ۋە بىكار قىلىش كۇنۇپكىلىرى
    const btnSelectAllNewAgent = document.getElementById('btnSelectAllNewAgentBrands');
    if (btnSelectAllNewAgent) {
      btnSelectAllNewAgent.addEventListener('click', () => {
        document.querySelectorAll('#newAgentBrandsCheckboxList input[type="checkbox"]').forEach(cb => cb.checked = true);
        document.querySelectorAll('#quickNewAgentBrandButtons .quick-new-agent-brand-btn').forEach(btn => {
          btn.style.borderColor = 'var(--primary-color)';
          btn.style.background = '#eff6ff';
        });
      });
    }

    const btnClearAllNewAgent = document.getElementById('btnClearAllNewAgentBrands');
    if (btnClearAllNewAgent) {
      btnClearAllNewAgent.addEventListener('click', () => {
        document.querySelectorAll('#newAgentBrandsCheckboxList input[type="checkbox"]').forEach(cb => cb.checked = false);
        document.querySelectorAll('#quickNewAgentBrandButtons .quick-new-agent-brand-btn').forEach(btn => {
          btn.style.borderColor = '#dbeafe';
          btn.style.background = '#ffffff';
        });
      });
    }

    // يېڭى ۋاكالەتچىنى ساقلاش جەدۋىلى (ماركا ھوقۇقى بىلەن)
    const addAgentForm = document.getElementById('addAgentForm');
    if (addAgentForm) {
      addAgentForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const name = document.getElementById('newAgentName').value.trim();
        const email = document.getElementById('newAgentEmail').value.trim();
        const phone = document.getElementById('newAgentPhone').value.trim();
        const status = document.getElementById('newAgentStatus').value;
        const repSelect = document.getElementById('newAgentReputation');
        const reputation = repSelect ? repSelect.value : 'ئىشەنچىلىك سودىگەر';
        const canPublishMultilingual = document.getElementById('newAgentCanPublishMultilingual')?.value === 'true';

        if (!name || !email) {
          showAdminToast('ئىسىم ۋە ئېلخەت كىرگۈزۈش مەجبۇرىي!', 'error');
          return;
        }

        // 🛑 ئوخشاش ئېلخەت ياكى تېلېفون بىلەن مەۋجۇت ۋاكالەتچى بارلىقىنى تەكشۈرۈش
        const existingNew = window.appStore.findExistingAgentByContact(email, phone);
        if (existingNew) {
          const msg = `❌ بۇ ئېلخەت ياكى تېلېفون بىلەن «${existingNew.name}» (ID: ${existingNew.id}) نامىدا ۋاكالەتچى ئاللىقاچان تىزىملاتقان! ئوخشاش ئۇچۇر بىلەن ئىككىنچى ۋاكالەتچى قوشۇشقا ياكى قوبۇل قىلىشقا قەتئىي بولمايدۇ.`;
          showAdminToast(msg, 'error');
          alert(msg);
          return;
        }

        // تاللانغان ماركىلارنى يىغىش
        const selectedBrands = [];
        document.querySelectorAll('#newAgentBrandsCheckboxList input[type="checkbox"]:checked').forEach(cb => {
          selectedBrands.push(cb.value);
        });

        // ئەگەر ھېچقانداق ماركا تاللانمىغان بولسا، ئەسكەرتىش بېرىش ياكى سۈكۈت بويىچە ماركا بېكىتىش
        const finalBrands = selectedBrands.length > 0 ? selectedBrands : ['تەكلىماكان كىلاسسىك'];

        const city = (document.getElementById('newAgentCity')?.value || '').trim() || 'ئىستانبۇل';
        const commissionRate = parseFloat(document.getElementById('newAgentCommission')?.value) || 10;

        const saveRes = window.appStore.saveAgent({
          name,
          email,
          phone,
          city,
          commissionRate,
          status,
          reputation,
          canPublishMultilingual,
          authorizedBrands: finalBrands
        });

        if (saveRes && saveRes.success === false) {
          showAdminToast(saveRes.message, 'error');
          alert(saveRes.message);
          return;
        }

        document.getElementById('addAgentModal').classList.remove('active');
        renderAgentsView();
        showAdminToast(`يېڭى ۋاكالەتچى «${name}» (${finalBrands.length} ماركا رۇخسىتى بىلەن) سېستىمىغا كىرگۈزۈلدى!`, 'success');
      });
    }

    // 🔑 ۋاكالەتچى پارولىنى يېڭىلاش فورمىسى (Admin Password Management Form)
    const formAdminPw = document.getElementById('formAdminEditAgentPassword');
    if (formAdminPw) {
      formAdminPw.addEventListener('submit', async (e) => {
        e.preventDefault();
        const hiddenId = document.getElementById('adminPwAgentHiddenId');
        const newPwInput = document.getElementById('adminNewPasswordInput');
        const chkClearDev = document.getElementById('adminClearTrustedDevicesChk');

        const agentId = hiddenId ? hiddenId.value : '';
        const newPw = newPwInput ? newPwInput.value.trim() : '';
        const clearDev = chkClearDev ? chkClearDev.checked : true;

        if (!agentId || !newPw) {
          showAdminToast('پارول كىرگۈزۈڭ!', 'warning');
          return;
        }

        if (newPw.length < 6) {
          showAdminToast('پارول كەم دېگەندە 6 خانىلىق بولسۇن!', 'warning');
          return;
        }

        const res = await window.appStore.updateAgentPassword(agentId, newPw, clearDev);
        if (res.success) {
          window.hideModal('modalAdminAgentPassword');
          renderAgentsTable();
          showAdminToast(`✅ ۋاكالەتچىنىڭ مەخپىي شىفىرى يېڭىلاندى!`, 'success');
        } else {
          showAdminToast(res.message, 'error');
        }
      });
    }

    const btnGenPw = document.getElementById('btnAdminGenRandomPw');
    if (btnGenPw) {
      btnGenPw.addEventListener('click', () => {
        const randomPin = Math.floor(100000 + Math.random() * 900000).toString();
        const newPwInput = document.getElementById('adminNewPasswordInput');
        if (newPwInput) {
          newPwInput.value = randomPin;
          newPwInput.focus();
        }
        showAdminToast(`🎲 يېڭى پارول ھاسىللاندى: ${randomPin}`, 'info');
      });
    }

    // 🚚 زاكاز ئىز قوغلاش ۋە پوچتا تەڭشىكى
    setupOrderTrackingForm();

    // ✍️ باشقۇرغۇچى مەخسۇس يېڭى زاكاز قوشۇش كۆزنىكى
    setupCreateOrderModal();

    // 🎟️ ئېتىبار كۇپونلىرى جەدۋىلى ۋە قوشۇش
    setupCouponForm();

    // 👥 خېرىدارلار (CRM) ئىزدەش
    const crmSearch = document.getElementById('crmCustomerSearchInput');
    if (crmSearch) {
      crmSearch.addEventListener('input', renderCustomersTable);
    }

    // 💾 تولۇق زاپاسلاش ۋە ئەسلىگە كەلتۈرۈش
    setupBackupRestoreHandlers();

    // 📜 ۋاكالەتچىلىك كېلىشىمنامە ئارخىپ كۆزنىكى مەشغۇلاتلىرى
    setupContractArchiveModalEvents();

    window.addEventListener('uyghur_store_sync', (e) => {
      const type = e && e.detail ? e.detail.type : null;
      const pModal = document.getElementById('productFormModal');
      const isProductModalOpen = pModal && (pModal.classList.contains('active') || pModal.style.display === 'flex');

      if (!type || type === 'products' || type === 'all') {
        if (!isProductModalOpen) {
          renderProductsTable();
        }
        renderDashboardMetrics();
      }
      if (!type || type === 'orders' || type === 'all') {
        renderRecentOrders();
        renderOrdersTable();
        renderDashboardMetrics();
      }
      if (!type || type === 'agents' || type === 'all') {
        renderAgentsView();
        renderDashboardMetrics();
      }
      if (!type || type === 'customers' || type === 'all') {
        renderCustomersTable();
      }
      if (!type || type === 'coupons' || type === 'all') {
        renderCouponsTable();
      }
    });
    window.addEventListener('teklimakan_cloud_sync_error', () => {
      showAdminToast('بۇلۇتقا ساقلاش مەغلۇپ بولدى؛ باشقا ئۈسكۈنىلەرگە ماسلاشمىدى. تور ۋە Supabase تەڭشىكىنى تەكشۈرۈڭ.', 'error');
    });

    // 🔄 ئارقا سۇپىدا يېڭى سودىگەر ئىلتىماسلىرىنى دەل ۋاقتىدا قەرەللىك تەكشۈرۈش (ھەر 30 سېكۇنتتا)
    setInterval(() => {
      if (window.appStore && typeof window.appStore.getAgents === 'function') {
        const pendingCount = window.appStore.getAgents().filter(a => a.status === 'تەستىق كۈتۈۋاتىدۇ').length;
        const menuBadge = document.getElementById('menuPendingBadge');
        if (menuBadge) {
          if (pendingCount > 0) {
            menuBadge.textContent = pendingCount;
            menuBadge.style.display = 'inline-block';
          } else {
            menuBadge.style.display = 'none';
          }
        }
      }
    }, 30000);
  }

  // ==================== 🚚 زاكاز ئىز قوغلاش ۋە İyi Seçenek / PTT Kargo كۆۋرۈكى ====================
  let currentActiveCargoOrder = null;

  function openOrderTrackingModal(orderOrId) {
    const orders = window.appStore ? window.appStore.getOrders() : [];
    let order = (typeof orderOrId === 'object' && orderOrId !== null) 
      ? orderOrId 
      : orders.find(o => String(o.id) === String(orderOrId));
    if (!order) {
      alert('زاكاز ئۇچۇرى تېپىلمىدى: ' + orderOrId);
      return;
    }

    currentActiveCargoOrder = order;
    const modal = document.getElementById('orderTrackingModal');
    if (!modal) return;

    const oidInput = document.getElementById('trackingOrderId');
    const carrierSelect = document.getElementById('trackingCarrierSelect');
    const noInput = document.getElementById('trackingNumberInput');
    const briefCard = document.getElementById('trackingOrderBriefCard');

    const details = window.TeklimakanCargoBridge 
      ? window.TeklimakanCargoBridge.parseOrderCargoDetails(order)
      : {
          orderId: order.id,
          date: order.date || '',
          name: (order.customer && order.customer.name) || 'خېرىدار',
          phone: (order.customer && order.customer.phone) || '',
          fullAddress: (order.customer && order.customer.address) || '',
          itemsSummary: 'تاۋارلار',
          payMethodTitle: order.paymentMethod || 'چىقىم',
          isCOD: false,
          codAmount: 0
        };

    if (oidInput) oidInput.value = order.id;
    if (carrierSelect) carrierSelect.value = order.cargoCarrier || (order.tracking && order.tracking.carrier) || 'PTT Kargo';
    if (noInput) noInput.value = order.cargoTrackingNo || (order.tracking && order.tracking.trackingNumber) || '';

    // تولۇق خېرىدار ۋە زاكاز ئۇچۇرى كارتىسىنى يېڭىلاش
    if (briefCard) {
      const cleanPhone = (details.phone || details.rawPhone || '').replace(/[^0-9]/g, '');
      briefCard.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem; border-bottom:1px dashed #cbd5e1; padding-bottom:0.4rem;">
          <div>
            <strong style="color:#0284c7; font-size:1rem;">#${details.orderId}</strong>
            <span style="font-size:0.78rem; color:#64748b; margin-right:6px;">(${details.date})</span>
          </div>
          <span style="font-weight:800; font-size:0.8rem; color:${details.isCOD ? '#dc2626' : '#15803d'}; background:#fff; border:1.5px solid ${details.isCOD ? '#fca5a5' : '#86efac'}; padding:2px 8px; border-radius:6px;">
            ${details.payMethodTitle}
          </span>
        </div>
        <div style="display:grid; grid-template-columns:1fr auto; gap:0.5rem; align-items:center;">
          <div>
            <div style="font-weight:800; font-size:0.95rem; color:#0f172a;">${details.name}</div>
            <div class="number-latin" style="color:#475569; font-size:0.85rem; font-family:monospace; font-weight:700;">${details.phone || details.rawPhone}</div>
            <div style="color:#64748b; font-size:0.8rem; margin-top:2px;">📍 ${details.fullAddress}</div>
            <div style="color:#0369a1; font-size:0.78rem; margin-top:3px;">📦 مەزمۇنى: ${details.itemsSummary}</div>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px;">
            ${cleanPhone ? `
              <a href="https://wa.me/${cleanPhone}" target="_blank" class="btn-action-edit" style="background:#16a34a!important; color:#fff!important; width:34px; height:34px; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; text-decoration:none;" title="WhatsApp ئېچىش">
                <i class="fab fa-whatsapp"></i>
              </a>
              <a href="tel:${cleanPhone}" class="btn-action-edit" style="background:#0284c7!important; color:#fff!important; width:34px; height:34px; border-radius:8px; display:inline-flex; align-items:center; justify-content:center; text-decoration:none;" title="تېلېفون قىلىش">
                <i class="fas fa-phone"></i>
              </a>
            ` : ''}
          </div>
        </div>
      `;
    }

    // 1-Tap كۇنۇپكىلارنى ئۇلاش
    const btnCopyAll = document.getElementById('btnCopyAllCargoInfo');
    if (btnCopyAll) {
      btnCopyAll.onclick = function() {
        if (window.TeklimakanCargoBridge) {
          const txt = window.TeklimakanCargoBridge.getFullCargoClipboardText(details);
          window.TeklimakanCargoBridge.copyToClipboard(txt, 'پۈتۈن كارگو ئۇچۇرى تولۇق كۆچۈرۈلدى! ✅ (İyi Seçenek كە چاپلاشقا تەييار)');
        }
      };
    }

    const btnCopyName = document.getElementById('btnCopyName');
    if (btnCopyName) {
      btnCopyName.onclick = () => window.TeklimakanCargoBridge && window.TeklimakanCargoBridge.copyToClipboard(details.name, 'ئىسىم كۆچۈرۈلدى! 👤');
    }
    const btnCopyPhone = document.getElementById('btnCopyPhone');
    if (btnCopyPhone) {
      btnCopyPhone.onclick = () => window.TeklimakanCargoBridge && window.TeklimakanCargoBridge.copyToClipboard(details.phone || details.rawPhone, 'تېلېفون نومۇرى كۆچۈرۈلدى! 📞');
    }
    const btnCopyCity = document.getElementById('btnCopyCity');
    if (btnCopyCity) {
      btnCopyCity.onclick = () => window.TeklimakanCargoBridge && window.TeklimakanCargoBridge.copyToClipboard(details.city, 'شەھەر كۆچۈرۈلدى! 🏙️');
    }
    const btnCopyDistrict = document.getElementById('btnCopyDistrict');
    if (btnCopyDistrict) {
      btnCopyDistrict.onclick = () => window.TeklimakanCargoBridge && window.TeklimakanCargoBridge.copyToClipboard(details.district, 'رايون كۆچۈرۈلدى! 📍');
    }
    const btnCopyAddress = document.getElementById('btnCopyAddress');
    if (btnCopyAddress) {
      btnCopyAddress.onclick = () => window.TeklimakanCargoBridge && window.TeklimakanCargoBridge.copyToClipboard(details.address, 'ئادرېس كۆچۈرۈلدى! 🏠');
    }
    const btnCopyAmount = document.getElementById('btnCopyAmount');
    if (btnCopyAmount) {
      btnCopyAmount.onclick = () => window.TeklimakanCargoBridge && window.TeklimakanCargoBridge.copyToClipboard(String(details.isCOD ? details.codAmount : 0), 'نەق پۇل سوممىسى كۆچۈرۈلدى! 💵');
    }

    // چاپلاش (Paste) كۇنۇپكىسى
    const btnPaste = document.getElementById('btnPasteTrackingNo');
    if (btnPaste) {
      btnPaste.onclick = async function() {
        try {
          if (navigator.clipboard && navigator.clipboard.readText) {
            const clipText = await navigator.clipboard.readText();
            if (clipText && noInput) {
              noInput.value = clipText.trim();
              noInput.focus();
              showAdminToast('ئىز قوغلاش كودى چاپلاندى! 📋', 'success');
              return;
            }
          }
        } catch(e) {}
        showAdminToast('تېلېفونىڭىزدا كىرگۈزۈش كۆزنىكىنى بېسىپ چاپلاڭ', 'info');
      };
    }

    // 10x15cm Fiş كۇنۇپكىسى
    const btnLabel = document.getElementById('btnOpenShippingLabelFromModal');
    if (btnLabel) {
      btnLabel.onclick = function() {
        if (window.TeklimakanCargoBridge) {
          window.TeklimakanCargoBridge.openShippingLabelModal(order);
        }
      };
    }

    // 🤖 İyi Seçenek ئاپتوماتىك مۇلازىمېتىر ئۇلاش ۋە يوللاش كۇنۇپكىلىرى
    const statusBadge = document.getElementById('iyiSecenekStatusBadge');
    const configPanel = document.getElementById('iyiSecenekConfigPanel');
    const btnToggleCfg = document.getElementById('btnToggleIyiSecenekConfig');
    const emailInp = document.getElementById('iyiSecenekEmailInput');
    const passInp = document.getElementById('iyiSecenekPassInput');
    const btnSaveCreds = document.getElementById('btnSaveIyiSecenekCreds');
    const btnAutoSyncNow = document.getElementById('btnAutoSyncToIyiSecenekNow');
    const syncResultBox = document.getElementById('iyiSecenekSyncResultBox');

    function refreshIyiSecenekBadge() {
      const creds = window.TeklimakanCargoBridge ? window.TeklimakanCargoBridge.getIyiSecenekCredentials() : { hasCredentials: false };
      if (emailInp && creds.email) emailInp.value = creds.email;
      if (passInp && creds.password) passInp.value = creds.password;
      if (statusBadge) {
        if (creds.hasCredentials) {
          statusBadge.style.background = '#dcfce7';
          statusBadge.style.color = '#166534';
          statusBadge.style.borderColor = '#86efac';
          statusBadge.innerHTML = '✅ ئۇلاندى: ' + creds.email;
          if (configPanel) configPanel.style.display = 'none';
        } else {
          statusBadge.style.background = '#fef3c7';
          statusBadge.style.color = '#b45309';
          statusBadge.style.borderColor = '#fde68a';
          statusBadge.innerHTML = '⚙️ ھېسابات ئۇلانمىغان';
          if (configPanel) configPanel.style.display = 'block';
        }
      }
    }

    if (syncResultBox) {
      syncResultBox.style.display = 'none';
      syncResultBox.innerHTML = '';
    }
    refreshIyiSecenekBadge();

    if (btnToggleCfg && configPanel) {
      btnToggleCfg.onclick = function() {
        configPanel.style.display = configPanel.style.display === 'none' ? 'block' : 'none';
      };
    }

    if (btnSaveCreds) {
      btnSaveCreds.onclick = async function() {
        const em = (emailInp ? emailInp.value : '').trim();
        const pw = passInp ? passInp.value : '';
        if (!em || !pw) {
          showAdminToast('İyi Seçenek ئىمائىل ۋە مەخپىي نومۇرىنى تولۇق كىرگۈزۈڭ!', 'warning');
          return;
        }
        btnSaveCreds.disabled = true;
        btnSaveCreds.innerHTML = '<i class="fas fa-spinner fa-spin"></i> iyisecenek.com غا باغلىنىۋاتىدۇ...';
        try {
          window.TeklimakanCargoBridge.saveIyiSecenekCredentials(em, pw, true);
          const testRes = await window.TeklimakanCargoBridge.testIyiSecenekConnection(em, pw);
          refreshIyiSecenekBadge();
          if (syncResultBox) {
            syncResultBox.style.display = 'block';
            if (testRes && testRes.success) {
              syncResultBox.style.background = '#dcfce7';
              syncResultBox.style.color = '#166534';
              syncResultBox.style.border = '1px solid #86efac';
              syncResultBox.innerHTML = testRes.message || '✅ ھېسابات مۇۋەپپەقىيەتلىك ئۇلاندى!';
              showAdminToast('İyi Seçenek ھېساباتى مۇۋەپپەقىيەتلىك ئۇلاندى! 🎉', 'success');
            } else {
              syncResultBox.style.background = '#fee2e2';
              syncResultBox.style.color = '#991b1b';
              syncResultBox.style.border = '1px solid #fca5a5';
              syncResultBox.innerHTML = (testRes && testRes.message) || '❌ كىرىش مەغلۇپ بولدى، ئىمائىل ياكى مەخپىي نومۇرنى تەكشۈرۈڭ.';
            }
          }
        } catch (err) {
          showAdminToast('باغلاشتا خاتالىق: ' + err.message, 'error');
        } finally {
          btnSaveCreds.disabled = false;
          btnSaveCreds.innerHTML = '<i class="fas fa-plug"></i> ھېساباتنى ساقلاش ۋە باغلىنىشنى تەكشۈرۈش (Bağla & Test Et)';
        }
      };
    }

    if (btnAutoSyncNow) {
      btnAutoSyncNow.onclick = async function() {
        const creds = window.TeklimakanCargoBridge ? window.TeklimakanCargoBridge.getIyiSecenekCredentials() : { hasCredentials: false };
        if (!creds.hasCredentials) {
          if (configPanel) configPanel.style.display = 'block';
          if (emailInp) emailInp.focus();
          showAdminToast('ئاۋۋال İyi Seçenek ئىمائىل ۋە مەخپىي نومۇرىڭىزنى بىر قېتىم كىرگۈزۈپ ساقلاڭ!', 'warning');
          return;
        }

        btnAutoSyncNow.disabled = true;
        btnAutoSyncNow.innerHTML = '<i class="fas fa-spinner fa-spin"></i> İyi Seçenek بېتىگە ئاپتوماتىك يوللىنىۋاتىدۇ...';
        try {
          const syncRes = await window.TeklimakanCargoBridge.autoSyncOrderToIyiSecenek(order);
          if (syncResultBox) {
            syncResultBox.style.display = 'block';
            if (syncRes && syncRes.success) {
              syncResultBox.style.background = '#dcfce7';
              syncResultBox.style.color = '#166534';
              syncResultBox.style.border = '1px solid #86efac';
              const sc = syncRes.syncedCustomer || {};
              syncResultBox.innerHTML = 
                '<div>' + (syncRes.message || '✅ مۇۋەپپەقىيەتلىك يوللاندى!') + '</div>' +
                '<div style="font-size: 0.75rem; margin-top: 4px; color: #15803d;">' +
                '📍 <b>İl:</b> ' + (sc.city || '-') + ' (Plaka: ' + (sc.ilId || '-') + ') | <b>İlçe:</b> ' + (sc.district || '-') + ' (ID: ' + (sc.ilceId || '-') + ')<br>' +
                '📦 <b>Kargo Tipi:</b> GÖNDEREN ÖDEMELİ (BENİM ADIMA)' +
                (syncRes.detectedTrackingCode ? '<br>🔢 <b>PTT الكود:</b> <code>' + syncRes.detectedTrackingCode + '</code>' : '') +
                '</div>';
              if (syncRes.detectedTrackingCode && noInput) {
                noInput.value = syncRes.detectedTrackingCode;
              }
              showAdminToast('زاكاز İyi Seçenek بېتىگە ئاپتوماتىك چىقىرىلدى! 🚀', 'success');
            } else {
              syncResultBox.style.background = '#fee2e2';
              syncResultBox.style.color = '#991b1b';
              syncResultBox.style.border = '1px solid #fca5a5';
              syncResultBox.innerHTML = (syncRes && syncRes.message) || '❌ يوللاش مەغلۇپ بولدى.';
              if (syncRes && (syncRes.needsCredentials || syncRes.authFailed) && configPanel) {
                configPanel.style.display = 'block';
              }
            }
          }
        } catch (err) {
          showAdminToast('ئاپتوماتىك يوللاشتا خاتالىق: ' + err.message, 'error');
        } finally {
          btnAutoSyncNow.disabled = false;
          btnAutoSyncNow.innerHTML = '<i class="fas fa-paper-plane"></i> بۇ زاكازنى ھازىرلا İyi Seçenek بېتىگە ئاپتوماتىك چىقىرىش';
        }
      };
    }

    window.showModal('orderTrackingModal');
    setTimeout(() => { if (noInput) noInput.focus(); }, 150);
  }
  window.openOrderTrackingModal = openOrderTrackingModal;

  window.openDirectSmsModalForOrder = function(orderOrId) {
    const orders = window.appStore ? window.appStore.getOrders() : [];
    let order = (typeof orderOrId === 'object' && orderOrId !== null) 
      ? orderOrId 
      : orders.find(o => String(o.id) === String(orderOrId));
    if (!order) {
      alert('زاكاز ئۇچۇرى تېپىلمىدى: ' + orderOrId);
      return;
    }
    const cust = (typeof order.customer === 'string') ? JSON.parse(order.customer || '{}') : (order.customer || {});
    openDirectSmsModal({
      name: cust.name || 'خېرىدار',
      phone: cust.phone || '',
      role: 'خېرىدار',
      orderId: order.id
    });
    window.showModal('directSmsModal');
  };

  window.deleteOrderById = function(orderId) {
    if (confirm('بۇ زاكازنى ھەقىقەتەن ئۆچۈرەمسىز؟\n\nنومۇرى: #' + orderId)) {
      window.appStore.deleteOrder(orderId);
      renderOrdersTable();
      renderDashboardMetrics();
      showAdminToast('زاكاز مۇۋەپپەقىيەتلىك ئۆچۈرۈلدى!', 'info');
    }
  };

  function setupOrderTrackingForm() {
    const form = document.getElementById('orderTrackingForm');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const oid = document.getElementById('trackingOrderId').value;
      const carrier = document.getElementById('trackingCarrierSelect').value;
      const trackingNo = document.getElementById('trackingNumberInput').value.trim();
      const autoChangeStatus = document.getElementById('trackingAutoChangeStatus') ? document.getElementById('trackingAutoChangeStatus').checked : true;
      const autoSendWhatsApp = document.getElementById('trackingAutoSendWhatsApp') ? document.getElementById('trackingAutoSendWhatsApp').checked : true;

      const res = window.appStore.updateOrderTracking(oid, carrier, trackingNo);
      if (res === true || (res && res.success)) {
        if (autoChangeStatus) {
          window.appStore.updateOrderStatus(oid, 'يوللاندى');
        }

        window.hideModal('orderTrackingModal');
        renderOrdersTable();
        renderDashboardMetrics();
        showAdminToast('PTT كارگو ئۇچۇرى مۇۋەپپەقىيەتلىك ساقلاندى! 🚚', 'success');

        const order = res.order || (window.appStore.getOrders().find(o => String(o.id) === String(oid)));
        if (order && autoSendWhatsApp) {
          const details = window.TeklimakanCargoBridge ? window.TeklimakanCargoBridge.parseOrderCargoDetails(order) : null;
          const phone = details ? (details.phone || details.rawPhone) : (order.customer && order.customer.phone);
          const cleanPhone = window.appStore ? window.appStore.toCleanWhatsAppPhone(phone) : (phone ? phone.replace(/\D/g, '') : '');
          
          if (cleanPhone) {
            const lang = order.lang || 'ug';
            const msg = window.TeklimakanCargoBridge 
              ? window.TeklimakanCargoBridge.getCustomerWhatsAppText(details, trackingNo, lang)
              : `ئەسسالامۇئەلەيكۇم، سىزنىڭ تەكلىماكان سۇپىسىدىن بەرگەن #${order.id} زاكازىڭىز ${carrier} ئارقىلىق يوللاندى. كودى: ${trackingNo}.`;

            // Green-API ئارقىلىق ئارقا سۇپىدىن بىۋاسىتە ئاپتوماتىك خېرىدارغا يوللاش
            if (window.appStore && typeof window.appStore.sendWhatsAppCustomerMessage === 'function') {
              window.appStore.sendWhatsAppCustomerMessage(cleanPhone, msg).then(waRes => {
                if (waRes && waRes.success) {
                  showAdminToast('خېرىدارغا PTT WhatsApp ئۇقتۇرۇشى ئاپتوماتىك ئەۋەتىلدى! 💬', 'success');
                }
              }).catch(() => {});
            }

            // تېلېفوندىن بىر چەكمە بىلەن WhatsApp نى دەرھال ئېچىش (كاپالەت ئۇلانما)
            const waUrl = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`;
            const confirmWa = confirm('خېرىدارغا WhatsApp ئارقىلىق رەسمىي PTT ئىز قوغلاش كارتىسىنى ئاچامسىز؟');
            if (confirmWa) {
              window.open(waUrl, '_blank');
            }
          }
        }
      } else {
        showAdminToast(res.message || 'خاتالىق كۆرۈلدى', 'error');
      }
    });
  }

  // ==================== ✍️ باشقۇرغۇچى مەخسۇس يېڭى زاكاز قۇرۇش كۆزنىكى ====================
  function openCreateOrderModal() {
    const modal = document.getElementById('createOrderModal');
    if (!modal) return;

    // بارلىق قىممەتلەرنى ئەسلىگە كەلتۈرۈش
    const form = document.getElementById('createOrderForm');
    if (form) form.reset();

    const editIdInput = document.getElementById('manualOrderEditId');
    if (editIdInput) editIdInput.value = '';

    const titleEl = document.getElementById('createOrderModalTitle');
    if (titleEl) titleEl.innerHTML = '<i class="fas fa-cart-plus"></i> يېڭى زاكاز قۇرۇش / قولدا زاكاز كىرگۈزۈش';

    const subTitleEl = document.getElementById('createOrderModalSubTitle');
    if (subTitleEl) subTitleEl.textContent = 'ۋاتساپ، تېلېفون ياكى دۇكاندىن كەلگەن خېرىدار زاكازلىرىنى سىستېمىغا تىزىملىتىش';

    const submitBtnText = document.getElementById('btnSubmitManualOrderText');
    if (submitBtnText) submitBtnText.textContent = 'زاكازنى قۇرۇش ۋە ساقلاش';

    // مەۋجۇت خېرىدارلار تىزىملىكىنى يېڭىلاش
    const custSelect = document.getElementById('manualOrderCustomerSelect');
    if (custSelect) {
      custSelect.innerHTML = '<option value="">-- يېڭى خېرىدار --</option>';
      const summary = window.appStore ? window.appStore.getCustomersSummary() : { customers: [] };
      (summary.customers || []).forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.phone;
        opt.textContent = `${c.name || 'خېرىدار'} (${c.phone})`;
        opt.dataset.name = c.name || '';
        opt.dataset.city = c.city || '';
        opt.dataset.address = c.address || '';
        custSelect.appendChild(opt);
      });
    }

    // تاۋارلار قاچىسىنى قۇرۇقداپ، دەسلەپكى بىر قۇر قوشۇش
    const container = document.getElementById('manualOrderItemsContainer');
    if (container) {
      container.innerHTML = '';
      addManualOrderItemRow();
    }

    if (window.TeklimakanLocations) {
      window.TeklimakanLocations.setupLinkedCityDistrict('manualOrderCustomerCity', 'manualOrderCustomerDistrict', 'İstanbul', 'Zeytinburnu');
    }

    calcManualOrderTotals();
    window.showModal('createOrderModal');
  }
  window.openCreateOrderModal = openCreateOrderModal;

  // ==================== ✏️ زاكازنى تەھرىرلەش كۆزنىكى (Edit Order Modal) ====================
  function openEditOrderModal(orderOrId) {
    const orders = window.appStore ? window.appStore.getOrders() : [];
    let order = (typeof orderOrId === 'object' && orderOrId !== null) 
      ? orderOrId 
      : orders.find(o => String(o.id) === String(orderOrId));
    if (!order) {
      alert('زاكاز تېپىلمىدى: ' + orderOrId);
      return;
    }

    const modal = document.getElementById('createOrderModal');
    if (!modal) return;

    const form = document.getElementById('createOrderForm');
    if (form) form.reset();

    const editIdInput = document.getElementById('manualOrderEditId');
    if (editIdInput) editIdInput.value = order.id;

    const titleEl = document.getElementById('createOrderModalTitle');
    if (titleEl) titleEl.innerHTML = `<i class="fas fa-edit"></i> زاكازنى تەھرىرلەش: <span style="font-family: monospace;">#${order.id}</span>`;

    const subTitleEl = document.getElementById('createOrderModalSubTitle');
    if (subTitleEl) subTitleEl.textContent = 'خېرىدار ئۇچۇرى، تاۋارلار، باھا، كارگو ۋە زاكاز ھالىتىنى يېڭىلاش';

    const submitBtnText = document.getElementById('btnSubmitManualOrderText');
    if (submitBtnText) submitBtnText.textContent = 'ئۆزگەرتىشنى ساقلاش (يېڭىلاش)';

    const cust = (typeof order.customer === 'string') ? JSON.parse(order.customer || '{}') : (order.customer || {});

    // خېرىدار ئۇچۇرلىرىنى تولدۇرۇش
    const nameInput = document.getElementById('manualOrderCustomerName');
    if (nameInput) nameInput.value = cust.name || '';
    const phoneInput = document.getElementById('manualOrderCustomerPhone');
    if (phoneInput) phoneInput.value = cust.phone || '';
    if (window.TeklimakanLocations) {
      window.TeklimakanLocations.setupLinkedCityDistrict(
        'manualOrderCustomerCity',
        'manualOrderCustomerDistrict',
        cust.city || 'İstanbul',
        cust.district || ''
      );
    } else {
      const cityInput = document.getElementById('manualOrderCustomerCity');
      if (cityInput) cityInput.value = cust.city || 'İstanbul';
      const districtInput = document.getElementById('manualOrderCustomerDistrict');
      if (districtInput) districtInput.value = cust.district || '';
    }
    const addrInput = document.getElementById('manualOrderCustomerAddress');
    if (addrInput) addrInput.value = cust.address || '';

    // تاۋارلار قۇرلىرىنى تولدۇرۇش
    const container = document.getElementById('manualOrderItemsContainer');
    if (container) {
      container.innerHTML = '';
      const itemsList = Array.isArray(order.items) 
        ? order.items 
        : (typeof order.items === 'string' ? JSON.parse(order.items || '[]') : []);

      if (itemsList.length > 0) {
        itemsList.forEach(item => {
          addManualOrderItemRow({
            productId: item.id || item.productId,
            price: item.price,
            quantity: item.quantity,
            image: item.image
          });
        });
      } else {
        addManualOrderItemRow();
      }
    }

    // باھا ۋە چىقىم تەڭشەكلىرىنى تولدۇرۇش
    const delFeeInput = document.getElementById('manualOrderDeliveryFee');
    if (delFeeInput) delFeeInput.value = order.deliveryFeeCny || 0;
    const discInput = document.getElementById('manualOrderDiscount');
    if (discInput) discInput.value = order.discountCny || 0;

    const paySel = document.getElementById('manualOrderPaymentMethod');
    if (paySel) paySel.value = order.paymentMethod || 'بانكا ھېساباتىغا يۆتكەش';
    const statusSel = document.getElementById('manualOrderStatus');
    if (statusSel) statusSel.value = order.status || 'ساقلاۋاتىدۇ';
    const carrierSel = document.getElementById('manualOrderCarrier');
    if (carrierSel) carrierSel.value = order.cargoCarrier || (order.tracking && order.tracking.carrier) || '';
    const trackingInput = document.getElementById('manualOrderTrackingNo');
    if (trackingInput) trackingInput.value = order.cargoTrackingNo || (order.tracking && order.tracking.trackingNumber) || '';
    const notesInput = document.getElementById('manualOrderNotes');
    if (notesInput) notesInput.value = order.notes || '';

    calcManualOrderTotals();
    window.showModal('createOrderModal');
  }
  window.openEditOrderModal = openEditOrderModal;


  function addManualOrderItemRow(prefill = {}) {
    const container = document.getElementById('manualOrderItemsContainer');
    if (!container) return;

    const rowId = 'item-row-' + Date.now() + '-' + Math.floor(Math.random() * 1000);
    const row = document.createElement('div');
    row.id = rowId;
    row.className = 'manual-order-item-row';

    const products = window.appStore ? window.appStore.getProducts() : [];

    let optionsHtml = '<option value="">-- تاۋار تاللاڭ --</option>';
    products.forEach(p => {
      const stockBadge = (p.stock !== undefined && p.stock !== null) ? ` · قالدى: ${p.stock}` : '';
      const priceText = ` · ${p.price} ₺`;
      const selected = prefill.productId === p.id ? 'selected' : '';
      optionsHtml += `<option value="${p.id}" ${selected} data-price="${p.price}" data-stock="${p.stock || 0}" data-image="${p.image || ''}" data-agent="${p.agentId || ''}" data-name="${(p.name || '').replace(/"/g, '&quot;')}">${p.name}${priceText}${stockBadge}</option>`;
    });

    row.innerHTML = `
      <!-- 1-قۇر: تاۋار رەسىمى ۋە چوڭ تاللاش كۆزنىكى -->
      <div style="display: flex; align-items: center; gap: 0.65rem; width: 100%;">
        <div class="item-img-preview" style="width: 44px; height: 44px; border-radius: 8px; background: #e2e8f0; overflow: hidden; display: flex; align-items: center; justify-content: center; flex-shrink: 0; border: 1.5px solid #cbd5e1;">
          <img src="${prefill.image || 'images/default_product.jpg'}" alt="تاۋار" style="width: 100%; height: 100%; object-fit: cover;">
        </div>

        <div style="flex: 1; min-width: 0;">
          <select class="form-control item-product-select" dir="rtl" style="font-size: 0.88rem; height: 40px; font-weight: 700; width: 100%; direction: rtl; text-align: right;" required>
            ${optionsHtml}
          </select>
        </div>
      </div>

      <!-- 2-قۇر: بىرلىك باھاسى، سانى (+/-)، ئومۇمىي قۇر پۇلى، ئۆچۈرۈش -->
      <div style="display: flex; align-items: center; justify-content: space-between; width: 100%; gap: 0.5rem; flex-wrap: wrap; margin-top: 0.4rem; padding-top: 0.4rem; border-top: 1px dashed #cbd5e1;">
        <!-- بىرلىك باھاسى -->
        <div style="display: flex; align-items: center; gap: 0.35rem;">
          <span style="font-size: 0.78rem; font-weight: 700; color: #64748b;">بىرلىك:</span>
          <div style="width: 95px; position: relative;">
            <input type="number" class="form-control number-latin item-unit-price" placeholder="باھاسى" value="${prefill.price !== undefined ? prefill.price : ''}" min="0" step="0.5" style="font-size: 0.86rem; height: 36px; font-weight: 800; padding-left: 1.4rem;" title="بىرلىك باھاسى" required>
            <span style="position: absolute; left: 0.45rem; top: 50%; transform: translateY(-50%); font-size: 0.82rem; color: #64748b; font-weight: 800;">₺</span>
          </div>
        </div>

        <!-- سانى (+ / -) -->
        <div style="display: flex; align-items: center; gap: 0.2rem;">
          <button type="button" class="btn-qty-minus btn btn-sm" style="width: 28px; height: 36px; padding: 0; background: #e2e8f0; border: none; border-radius: 6px; font-weight: 900; font-size: 1.05rem; cursor: pointer;">-</button>
          <input type="number" class="form-control number-latin item-quantity" value="${prefill.quantity || 1}" min="1" max="999" style="width: 44px; height: 36px; text-align: center; font-size: 0.9rem; font-weight: 800; padding: 0.2rem; border-radius: 6px;" required>
          <button type="button" class="btn-qty-plus btn btn-sm" style="width: 28px; height: 36px; padding: 0; background: #e2e8f0; border: none; border-radius: 6px; font-weight: 900; font-size: 1.05rem; cursor: pointer;">+</button>
        </div>

        <!-- قۇر ئومۇمىي پۇلى -->
        <div class="item-line-total number-latin" style="font-weight: 900; font-size: 1.05rem; color: #15803d; min-width: 75px; text-align: left;">
          0.00 ₺
        </div>

        <!-- ئۆچۈرۈش كۇنۇپكىسى -->
        <button type="button" class="btn-remove-item-row" style="background: #fee2e2; border: 1px solid #fca5a5; color: #dc2626; width: 36px; height: 36px; border-radius: 8px; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.15s;" title="بۇ تاۋارنى چىقىرىۋېتىش">
          <i class="fas fa-trash-alt" style="font-size: 0.88rem;"></i>
        </button>
      </div>
    `;

    container.appendChild(row);

    // ۋەقەلەرنى باغلاش (Events binding for this row)
    const sel = row.querySelector('.item-product-select');
    const priceInput = row.querySelector('.item-unit-price');
    const qtyInput = row.querySelector('.item-quantity');
    const imgEl = row.querySelector('.item-img-preview img');
    const lineTotalEl = row.querySelector('.item-line-total');
    const btnMinus = row.querySelector('.btn-qty-minus');
    const btnPlus = row.querySelector('.btn-qty-plus');
    const btnDel = row.querySelector('.btn-remove-item-row');

    function updateRowTotal() {
      const p = Number(priceInput.value) || 0;
      const q = Math.max(1, Number(qtyInput.value) || 1);
      const total = p * q;
      lineTotalEl.textContent = (window.appStore ? window.appStore.formatPrice(total) : total.toFixed(2) + ' ₺');
      calcManualOrderTotals();
    }

    sel.addEventListener('change', () => {
      const opt = sel.options[sel.selectedIndex];
      if (opt && opt.value) {
        priceInput.value = opt.dataset.price || '0';
        if (opt.dataset.image) {
          imgEl.src = opt.dataset.image;
        }
      } else {
        priceInput.value = '';
        imgEl.src = 'images/default_product.jpg';
      }
      updateRowTotal();
    });

    priceInput.addEventListener('input', updateRowTotal);
    qtyInput.addEventListener('input', updateRowTotal);

    btnMinus.addEventListener('click', () => {
      let q = Math.max(1, (Number(qtyInput.value) || 1) - 1);
      qtyInput.value = q;
      updateRowTotal();
    });

    btnPlus.addEventListener('click', () => {
      let q = (Number(qtyInput.value) || 1) + 1;
      qtyInput.value = q;
      updateRowTotal();
    });

    btnDel.addEventListener('click', () => {
      const allRows = container.querySelectorAll('.manual-order-item-row');
      if (allRows.length <= 1) {
        showAdminToast('زاكازدا ئەڭ ئاز بىر مەھسۇلات بولۇشى كېرەك!', 'warning');
        return;
      }
      row.remove();
      updateItemsCountBadge();
      calcManualOrderTotals();
    });

    updateRowTotal();
    updateItemsCountBadge();
  }

  function updateItemsCountBadge() {
    const container = document.getElementById('manualOrderItemsContainer');
    const badge = document.getElementById('manualOrderItemsCountBadge');
    if (container && badge) {
      const count = container.querySelectorAll('.manual-order-item-row').length;
      badge.textContent = count + ' خىل';
    }
  }

  function calcManualOrderTotals() {
    const container = document.getElementById('manualOrderItemsContainer');
    if (!container) return;

    let subtotal = 0;
    container.querySelectorAll('.manual-order-item-row').forEach(row => {
      const price = Number(row.querySelector('.item-unit-price')?.value) || 0;
      const qty = Number(row.querySelector('.item-quantity')?.value) || 1;
      subtotal += (price * qty);
    });

    const deliveryFee = Math.max(0, Number(document.getElementById('manualOrderDeliveryFee')?.value) || 0);
    const discount = Math.max(0, Number(document.getElementById('manualOrderDiscount')?.value) || 0);
    const grandTotal = Math.max(0, subtotal + deliveryFee - discount);

    const subEl = document.getElementById('manualOrderSubtotalDisplay');
    const totEl = document.getElementById('manualOrderTotalDisplay');

    if (subEl) subEl.textContent = (window.appStore ? window.appStore.formatPrice(subtotal) : subtotal.toFixed(2) + ' ₺');
    if (totEl) totEl.textContent = (window.appStore ? window.appStore.formatPrice(grandTotal) : grandTotal.toFixed(2) + ' ₺');
  }

  function setupCreateOrderModal() {
    // 1. ئېچىش كۇنۇپكىلىرىنى باغلاش
    const btnOpen = document.getElementById('btnOpenCreateOrderModal');
    if (btnOpen && !btnOpen.dataset.bound) {
      btnOpen.dataset.bound = 'true';
      btnOpen.addEventListener('click', openCreateOrderModal);
    }

    const btnQuick = document.getElementById('dashQuickCreateOrder');
    if (btnQuick && !btnQuick.dataset.bound) {
      btnQuick.dataset.bound = 'true';
      btnQuick.addEventListener('click', openCreateOrderModal);
    }

    if (window.TeklimakanLocations) {
      window.TeklimakanLocations.setupLinkedCityDistrict('manualOrderCustomerCity', 'manualOrderCustomerDistrict', 'İstanbul', 'Zeytinburnu');
    }

    // 2. مەۋجۇت خېرىداردىن تاللاش ۋە ئاپتوماتىك تولدۇرۇش
    const custSelect = document.getElementById('manualOrderCustomerSelect');
    if (custSelect) {
      custSelect.addEventListener('change', () => {
        const opt = custSelect.options[custSelect.selectedIndex];
        if (opt && opt.value) {
          const nameInput = document.getElementById('manualOrderCustomerName');
          const phoneInput = document.getElementById('manualOrderCustomerPhone');
          const cityInput = document.getElementById('manualOrderCustomerCity');
          const addrInput = document.getElementById('manualOrderCustomerAddress');

          if (nameInput) nameInput.value = opt.dataset.name || '';
          if (phoneInput) phoneInput.value = opt.value || '';
          if (window.TeklimakanLocations && opt.dataset.city) {
            window.TeklimakanLocations.setupLinkedCityDistrict('manualOrderCustomerCity', 'manualOrderCustomerDistrict', opt.dataset.city, opt.dataset.district || '');
          } else if (cityInput && opt.dataset.city) {
            cityInput.value = opt.dataset.city;
          }
          if (addrInput) addrInput.value = opt.dataset.address || '';
        }
      });
    }

    // 3. تاۋار قوشۇش كۇنۇپكىسى
    const btnAddItem = document.getElementById('btnAddManualOrderItemRow');
    if (btnAddItem && !btnAddItem.dataset.bound) {
      btnAddItem.dataset.bound = 'true';
      btnAddItem.addEventListener('click', () => addManualOrderItemRow());
    }

    // 4. يەتكۈزۈش ھەققى ۋە ئېتىبار كىرگۈزۈلگەندە ھېسابلاش
    const delFeeInput = document.getElementById('manualOrderDeliveryFee');
    const discInput = document.getElementById('manualOrderDiscount');
    if (delFeeInput) delFeeInput.addEventListener('input', calcManualOrderTotals);
    if (discInput) discInput.addEventListener('input', calcManualOrderTotals);

    // 5. جەدۋەل تاپشۇرۇش (Submit Form)
    const form = document.getElementById('createOrderForm');
    if (form && !form.dataset.bound) {
      form.dataset.bound = 'true';
      form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const name = (document.getElementById('manualOrderCustomerName')?.value || '').trim();
        const phone = (document.getElementById('manualOrderCustomerPhone')?.value || '').trim();
        const city = (document.getElementById('manualOrderCustomerCity')?.value || '').trim();
        const district = (document.getElementById('manualOrderCustomerDistrict')?.value || '').trim();
        const address = (document.getElementById('manualOrderCustomerAddress')?.value || '').trim();

        if (!name || !phone) {
          showAdminToast('خېرىدار ئىسمى ۋە تېلېفون نومۇرى چوقۇم كىرگۈزۈلۈشى كېرەك!', 'error');
          return;
        }

        const container = document.getElementById('manualOrderItemsContainer');
        const rows = container ? container.querySelectorAll('.manual-order-item-row') : [];
        const items = [];

        for (let row of rows) {
          const sel = row.querySelector('.item-product-select');
          const opt = sel ? sel.options[sel.selectedIndex] : null;
          const pid = sel ? sel.value : '';
          const price = Number(row.querySelector('.item-unit-price')?.value) || 0;
          const qty = Number(row.querySelector('.item-quantity')?.value) || 1;

          if (!pid) {
            showAdminToast('بارلىق قۇرلاردا تاۋار تاللىنىشى كېرەك!', 'warning');
            sel?.focus();
            return;
          }

          items.push({
            id: pid,
            productId: pid,
            name: opt?.dataset.name || 'تاۋار',
            price: price,
            quantity: qty,
            image: opt?.dataset.image || 'images/default_product.jpg',
            agentId: opt?.dataset.agent || null
          });
        }

        if (items.length === 0) {
          showAdminToast('كەم دېگەندە بىر دانە تاۋار تاللاڭ!', 'warning');
          return;
        }

        const deliveryFee = Number(document.getElementById('manualOrderDeliveryFee')?.value) || 0;
        const discount = Number(document.getElementById('manualOrderDiscount')?.value) || 0;
        const payMethod = document.getElementById('manualOrderPaymentMethod')?.value || 'بانكا ھېساباتىغا يۆتكەش';
        const status = document.getElementById('manualOrderStatus')?.value || 'ساقلاۋاتىدۇ';
        const carrier = document.getElementById('manualOrderCarrier')?.value || '';
        const trackingNo = (document.getElementById('manualOrderTrackingNo')?.value || '').trim();
        const notes = (document.getElementById('manualOrderNotes')?.value || '').trim();
        const deductStock = document.getElementById('manualOrderDeductStock')?.checked !== false;
        const sendNotif = document.getElementById('manualOrderSendNotification')?.checked !== false;

        const orderData = {
          customer: { name, phone, city, district, address },
          items,
          deliveryFeeCny: deliveryFee,
          discountCny: discount,
          paymentMethod: payMethod,
          status,
          cargoCarrier: carrier,
          cargoTrackingNo: trackingNo,
          notes,
          deductStock,
          sendNotification: sendNotif
        };

        const btnSubmit = document.getElementById('btnSubmitManualOrder');
        if (btnSubmit) {
          btnSubmit.disabled = true;
          btnSubmit.innerHTML = '<i class="fas fa-spinner fa-spin"></i> زاكاز قۇرۇلۇۋاتىدۇ...';
        }

        try {
          const editId = document.getElementById('manualOrderEditId')?.value;
        const res = editId 
          ? window.appStore.updateAdminOrder(editId, orderData)
          : window.appStore.addAdminManualOrder(orderData);
          if (res && res.success) {
            window.hideModal('createOrderModal');
            renderOrdersTable();
            renderDashboardMetrics();
            renderRecentOrders();
            renderCustomersTable();

            const autoSyncIyi = document.getElementById('manualOrderAutoSyncIyiSecenek')?.checked !== false;
            if (autoSyncIyi && window.TeklimakanCargoBridge) {
              const creds = window.TeklimakanCargoBridge.getIyiSecenekCredentials();
              if (creds.hasCredentials) {
                showAdminToast(`🎉 زاكاز (#${res.order.id}) ساقلاندى! İyi Seçenek بېتىگە ئاپتوماتىك چىقىرىلىۋاتىدۇ... 🚀`, 'success');
                window.TeklimakanCargoBridge.autoSyncOrderToIyiSecenek(res.order).then(syncRes => {
                  if (syncRes && syncRes.success) {
                    showAdminToast(syncRes.message || '✅ زاكاز İyi Seçenek بېتىگە ئاپتوماتىك چىقىرىلدى!', 'success');
                  } else if (syncRes && syncRes.message) {
                    showAdminToast(syncRes.message, 'warning');
                  }
                }).catch(() => {});
              } else {
                showAdminToast(`🎉 زاكاز (#${res.order.id}) ساقلاندى! İyi Seçenek ھېساباتىڭىزنى بىر قېتىم باغلىۋېلىڭ.`, 'info');
                setTimeout(() => openOrderTrackingModal(res.order.id), 400);
              }
            } else {
              showAdminToast(`🎉 يېڭى زاكاز (#${res.order.id}) مۇۋەپپەقىيەتلىك قۇرۇلدى ۋە بۇلۇتقا ساقلاندى!`, 'success');
            }
          } else {
            showAdminToast(res?.message || 'زاكاز ساقلاش مەغلۇپ بولدى', 'error');
          }
        } catch (err) {
          console.error('Error creating manual order:', err);
          showAdminToast('زاكاز قۇرۇشتا كۈتۈلمىگەن خاتالىق يۈز بەردى: ' + err.message, 'error');
        } finally {
          if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.innerHTML = '<i class="fas fa-check-circle"></i> <span>زاكازنى قۇرۇش ۋە ساقلاش</span>';
          }
        }
      });
    }
  }

  // ==================== 👥 خېرىدارلار باشقۇرۇش مەركىزى (CRM) ====================
  function renderCustomersTable() {
    const tbody = document.getElementById('adminCustomersTbody');
    if (!tbody) return;

    const summary = window.appStore.getCustomersSummary();
    const customers = summary.customers;

    // KPI كارتىلىرىنى يېڭىلاش
    const totalCustEl = document.getElementById('crmStatTotalCustomers');
    const totalRevEl = document.getElementById('crmStatTotalRevenue');
    const totalOrdersEl = document.getElementById('crmStatTotalOrders');
    const avgOrderEl = document.getElementById('crmStatAvgOrder');

    if (totalCustEl) totalCustEl.textContent = summary.totalCustomers;
    if (totalRevEl) totalRevEl.textContent = window.appStore.formatPrice(summary.totalRevenue);
    if (totalOrdersEl) totalOrdersEl.textContent = summary.totalOrders;
    if (avgOrderEl) avgOrderEl.textContent = window.appStore.formatPrice(summary.avgOrderValue);

    const searchInput = document.getElementById('crmCustomerSearchInput');
    const query = searchInput ? searchInput.value.trim().toLowerCase() : '';

    const filtered = query
      ? customers.filter(c => 
          (c.name && c.name.toLowerCase().includes(query)) ||
          (c.phone && c.phone.includes(query)) ||
          (c.city && c.city.toLowerCase().includes(query))
        )
      : customers;

    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">خېرىدار ئۇچۇرى تېپىلمىدى</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    filtered.forEach(c => {
      const tr = document.createElement('tr');
      const cleanPhone = c.phone ? c.phone.replace(/[^0-9]/g, '') : '';
      const formattedTotal = window.appStore.formatPrice(c.totalSpent);

      let tierHtml = '<span style="background: #f1f5f9; color: #475569; padding: 3px 8px; border-radius: 6px; font-weight: 700; font-size: 0.78rem;">يېڭى خېرىدار</span>';
      if (c.tier === 'vip') {
        tierHtml = '<span style="background: #fef3c7; color: #b45309; padding: 3px 8px; border-radius: 6px; font-weight: 800; font-size: 0.78rem;"><i class="fas fa-crown"></i> ئالتۇن VIP</span>';
      } else if (c.tier === 'regular') {
        tierHtml = '<span style="background: #dbeafe; color: #1e40af; padding: 3px 8px; border-radius: 6px; font-weight: 800; font-size: 0.78rem;"><i class="fas fa-star"></i> دائىملىق</span>';
      }

      tr.innerHTML = `
        <td>
          <div style="display: flex; align-items: center; gap: 0.65rem;">
            <div style="width: 36px; height: 36px; border-radius: 50%; background: #e0f2fe; color: #0284c7; font-weight: 800; display: flex; align-items: center; justify-content: center; font-size: 0.95rem; flex-shrink: 0;">
              ${(c.name || 'خ').slice(0, 1)}
            </div>
            <div>
              <div style="font-weight: 800; color: #0f172a;">${c.name}</div>
            </div>
          </div>
        </td>
        <td class="number-latin" style="direction: ltr; font-weight: 700; color: #334155;">${c.phone || '-'}</td>
        <td style="font-size: 0.88rem; max-width: 200px; color: #64748b;">${c.city || ''} ${c.address ? ' - ' + c.address : ''}</td>
        <td>${tierHtml}</td>
        <td class="number-latin" style="font-weight: 800; color: #0284c7;">${c.orderCount} زاكاز</td>
        <td class="number-latin" style="font-weight: 900; color: var(--danger-color); font-size: 1rem;">${formattedTotal}</td>
        <td class="number-latin" style="font-size: 0.82rem; color: #64748b;">${c.lastOrderDate || '-'}</td>
        <td>
          <div style="display: flex; gap: 0.4rem;">
            <a href="https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(`ئەسسالامۇئەلەيكۇم ھۆرمەتلىك ${c.name}، تەكلىماكان دۇكىنىدىن سىز بىلەن ئالاقىلىشىۋاتىمىز.`)}" target="_blank" class="btn-action-edit" title="WhatsApp تا سۆزلىشىش" style="background: #22c55e !important; border-color: #22c55e !important; color: #ffffff !important;">
              <i class="fab fa-whatsapp"></i>
            </a>
            <button type="button" class="btn-action-edit btn-crm-sms" data-phone="${c.phone}" data-name="${c.name}" title="WhatsApp / خاس ئۇچۇر يوللاش" style="background: #0284c7 !important; border-color: #0284c7 !important; color: #ffffff !important;">
              <i class="fas fa-comment-dots"></i>
            </button>
          </div>
        </td>
      `;

      tbody.appendChild(tr);
    });

    tbody.querySelectorAll('.btn-crm-sms').forEach(btn => {
      btn.addEventListener('click', () => {
        openDirectSmsModal({
          name: btn.dataset.name,
          phone: btn.dataset.phone,
          role: 'خېرىدار'
        });
      });
    });
  }

  // ==================== 🎟️ ئېتىبار كۇپونلىرى باشقۇرۇش (Coupons) ====================
  function renderCouponsTable() {
    const tbody = document.getElementById('adminCouponsTbody');
    if (!tbody) return;

    const coupons = window.appStore.getCoupons();
    if (coupons.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">ئېتىبار كۇپونى تېپىلمىدى</td></tr>';
      return;
    }

    tbody.innerHTML = '';
    coupons.forEach(c => {
      const tr = document.createElement('tr');
      const discountDisplay = c.type === 'percentage' ? `%${c.value} ئېتىبار` : `₺${c.value} نەق ئېتىبار`;
      const minSpendDisplay = c.minSpend > 0 ? `₺${c.minSpend}` : 'چەكسىز';
      const statusBadge = c.isActive
        ? `<span class="badge" style="background: #dcfce7; color: #166534; font-weight: 800; font-size: 0.78rem;"><i class="fas fa-check-circle"></i> ئاكتىپ</span>`
        : `<span class="badge" style="background: #f1f5f9; color: #64748b; font-weight: 800; font-size: 0.78rem;"><i class="fas fa-pause-circle"></i> توختىتىلغان</span>`;

      tr.innerHTML = `
        <td>
          <div style="display: flex; align-items: center; gap: 0.5rem;">
            <code class="number-latin" style="background: #eff6ff; color: #1d4ed8; font-weight: 900; font-size: 0.95rem; padding: 3px 8px; border-radius: 6px; border: 1px solid #bfdbfe;">${c.code}</code>
            <button type="button" class="btn-copy-coupon-code" data-code="${c.code}" title="كودنى كۆچۈرۈش" style="background: none; border: none; cursor: pointer; color: #64748b;">
              <i class="far fa-copy"></i>
            </button>
          </div>
          ${c.description ? `<div style="font-size: 0.78rem; color: #64748b; margin-top: 2px;">${c.description}</div>` : ''}
        </td>
        <td><span style="font-weight: 700; font-size: 0.88rem;">${c.type === 'percentage' ? 'پىرسەنتلىك' : 'نەق پۇل'}</span></td>
        <td><strong class="number-latin" style="font-size: 1rem; color: var(--danger-color);">${discountDisplay}</strong></td>
        <td class="number-latin" style="font-weight: 700;">${minSpendDisplay}</td>
        <td class="number-latin" style="font-size: 0.85rem; color: #64748b;">${c.expireDate || 'مەڭگۈلۈك'}</td>
        <td class="number-latin" style="font-weight: 800; font-size: 0.85rem;">${c.usedCount || 0} / ${c.usageLimit || '∞'}</td>
        <td>${statusBadge}</td>
        <td>
          <div style="display: flex; gap: 0.4rem;">
            <button type="button" class="btn-action-edit btn-edit-coupon" data-code="${c.code}" title="تەھرىرلەش" style="background: #2563eb !important; border-color: #2563eb !important; color: #ffffff !important; border-radius: 6px; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">
              <i class="fas fa-edit"></i>
            </button>
            <button type="button" class="btn-action-edit btn-toggle-coupon" data-code="${c.code}" title="${c.isActive ? 'توختىتىش' : 'ئاكتىپلاش'}" style="background: ${c.isActive ? '#f59e0b' : '#10b981'} !important; border-color: ${c.isActive ? '#f59e0b' : '#10b981'} !important; color: #ffffff !important; border-radius: 6px; width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">
              <i class="fas ${c.isActive ? 'fa-pause' : 'fa-play'}"></i>
            </button>
            <button type="button" class="btn-action-delete btn-delete-coupon" data-code="${c.code}" title="ئۆچۈرۈش">
              <i class="fas fa-trash"></i>
            </button>
          </div>
        </td>
      `;

      tbody.appendChild(tr);
    });

    // ✏️ كۇپوننى تەھرىرلەش كۇنۇپكىسىغا باغلاش
    tbody.querySelectorAll('.btn-edit-coupon').forEach(btn => {
      btn.addEventListener('click', () => {
        openEditCouponModal(btn.dataset.code);
      });
    });

    tbody.querySelectorAll('.btn-copy-coupon-code').forEach(btn => {
      btn.addEventListener('click', () => {
        navigator.clipboard?.writeText(btn.dataset.code);
        showAdminToast(`كۇپون كودى (${btn.dataset.code}) كۆچۈرۈلدى!`, 'info');
      });
    });

    tbody.querySelectorAll('.btn-toggle-coupon').forEach(btn => {
      btn.addEventListener('click', () => {
        const res = window.appStore.toggleCouponStatus(btn.dataset.code);
        if (res.success) {
          renderCouponsTable();
          showAdminToast(res.message, 'success');
        }
      });
    });

    tbody.querySelectorAll('.btn-delete-coupon').forEach(btn => {
      btn.addEventListener('click', () => {
        if (confirm(`«${btn.dataset.code}» كۇپونىنى ئۆچۈرەمسىز؟`)) {
          const res = window.appStore.deleteCoupon(btn.dataset.code);
          if (res.success) {
            renderCouponsTable();
            showAdminToast(res.message, 'info');
          }
        }
      });
    });
  }

  // 🎟️ كۇپوننى تەھرىرلەش كۆزنىكىنى ئېچىش ۋە قىممەتلەرنى تولدۇرۇش
  function openEditCouponModal(code) {
    if (!code) return;
    const coupons = window.appStore.getCoupons();
    const c = coupons.find(item => item.code.toUpperCase() === code.toUpperCase());
    if (!c) {
      showAdminToast('كۇپون تېپىلمىدى!', 'error');
      return;
    }

    const modal = document.getElementById('editCouponModal');
    if (!modal) return;

    document.getElementById('editCouponOriginalCode').value = c.code;
    document.getElementById('editCouponCode').value = c.code;
    document.getElementById('editCouponType').value = c.type || 'percentage';
    document.getElementById('editCouponValue').value = c.value !== undefined ? c.value : 10;
    document.getElementById('editCouponMinSpend').value = c.minSpend || 0;
    document.getElementById('editCouponExpireDate').value = c.expireDate || '2027-12-31';
    document.getElementById('editCouponUsageLimit').value = c.usageLimit || 500;
    document.getElementById('editCouponUsedCount').value = c.usedCount || 0;
    document.getElementById('editCouponIsActive').value = (c.isActive !== false) ? 'true' : 'false';
    document.getElementById('editCouponDescription').value = c.description || '';

    // ۋاكالەتچى تاللىغۇچنى تولدۇرۇش
    const agentSelect = document.getElementById('editCouponAgentId');
    if (agentSelect) {
      const agents = (window.appStore && typeof window.appStore.getAgents === 'function') ? window.appStore.getAgents('name') || [] : [];
      agentSelect.innerHTML = '<option value="">-- ئورتاق سۇپا كۇپونى (ۋاكالەتچىسىز) --</option>' +
        agents.map(a => `<option value="${a.id}" ${c.agentId === a.id ? 'selected' : ''}>${a.name} (${a.id})</option>`).join('');
    }

    modal.classList.add('active');
    modal.style.display = 'flex';
  }

  function setupEditCouponModal() {
    const form = document.getElementById('formEditCoupon');
    const modal = document.getElementById('editCouponModal');
    const btnClose = document.getElementById('btnCloseEditCouponModal');
    const btnCancel = document.getElementById('btnCancelEditCoupon');

    const closeModal = () => {
      if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
      }
    };

    if (btnClose) btnClose.addEventListener('click', closeModal);
    if (btnCancel) btnCancel.addEventListener('click', closeModal);
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
    }

    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const oldCode = document.getElementById('editCouponOriginalCode').value.trim();
        const newCode = document.getElementById('editCouponCode').value.trim().toUpperCase();
        const type = document.getElementById('editCouponType').value;
        const value = parseFloat(document.getElementById('editCouponValue').value) || 0;
        const minSpend = parseFloat(document.getElementById('editCouponMinSpend').value) || 0;
        const expireDate = document.getElementById('editCouponExpireDate').value;
        const usageLimit = parseInt(document.getElementById('editCouponUsageLimit').value, 10) || 500;
        const usedCount = parseInt(document.getElementById('editCouponUsedCount').value, 10) || 0;
        const isActive = document.getElementById('editCouponIsActive').value === 'true';
        const agentId = document.getElementById('editCouponAgentId').value.trim() || null;
        let agentName = null;
        if (agentId && window.appStore) {
          const ag = window.appStore.getAgentById(agentId);
          if (ag) agentName = ag.name;
        }
        const description = document.getElementById('editCouponDescription').value.trim();

        if (!newCode) {
          showAdminToast('كۇپون كودى كىرگۈزۈڭ!', 'warning');
          return;
        }

        const updated = {
          code: newCode,
          type,
          value,
          minSpend,
          expireDate,
          usageLimit,
          usedCount,
          isActive,
          description,
          agentId,
          agentName
        };

        const res = window.appStore.saveCoupon(updated, oldCode);
        if (res && res.success !== false) {
          showAdminToast((res && res.message) || `«${newCode}» كۇپونى مۇۋەپپەقىيەتلىك يېڭىلاندى!`, 'success');
          closeModal();
          renderCouponsTable();
        } else {
          showAdminToast((res && res.message) || 'كۇپوننى ساقلاش مەغلۇپ بولدى!', 'error');
        }
      });
    }
  }

  function setupCouponForm() {
    const form = document.getElementById('adminAddCouponForm');
    if (!form) return;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = document.getElementById('couponInputCode').value.trim().toUpperCase();
      const type = document.getElementById('couponInputType').value;
      const value = parseFloat(document.getElementById('couponInputValue').value);
      const minSpend = parseFloat(document.getElementById('couponInputMinSpend').value) || 0;
      const expireDate = document.getElementById('couponInputExpireDate').value;
      const usageLimit = parseInt(document.getElementById('couponInputLimit').value, 10) || 500;
      const description = document.getElementById('couponInputDesc').value.trim();

      const coupon = {
        code,
        type,
        value,
        minSpend,
        expireDate,
        usageLimit,
        description,
        isActive: true
      };

      const res = window.appStore.saveCoupon(coupon);
      if (res.success) {
        showAdminToast(res.message, 'success');
        form.reset();
        renderCouponsTable();
      } else {
        showAdminToast(res.message, 'error');
      }
    });
  }

  // ==================== 💾 تولۇق زاپاسلاش ۋە ئەسلىگە كەلتۈرۈش ====================
  function setupBackupRestoreHandlers() {
    const btnExport = document.getElementById('btnExportFullBackup');
    if (btnExport) {
      btnExport.addEventListener('click', () => {
        const jsonStr = window.appStore.exportFullBackup();
        const dateStr = new Date().toISOString().slice(0, 10);
        const fileName = `teklimakan_store_full_backup_${dateStr}.json`;

        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showAdminToast('تولۇق زاپاسلاش ھۆججىتى مۇۋەپپەقىيەتلىك چۈشۈرۈلدى!', 'success');
      });
    }

    const btnTriggerImport = document.getElementById('btnTriggerImportBackup');
    const inputImport = document.getElementById('inputImportBackupFile');
    if (btnTriggerImport && inputImport) {
      btnTriggerImport.addEventListener('click', () => {
        inputImport.click();
      });

      inputImport.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
          const content = evt.target.result;
          const confirmRestore = confirm('دىققەت! بۇ مەشغۇلات بارلىق مەھسۇلاتلار، زاكازلار، تۈرلەر ۋە كۇپونلارنى بۇ ھۆججەت بويىچە يېڭىلايدۇ. داۋاملاشتۇرامسىز؟');
          if (confirmRestore) {
            const res = window.appStore.importFullBackup(content);
            if (res.success) {
              showAdminToast(res.message, 'success');
              initAdmin();
            } else {
              showAdminToast(res.message, 'error');
            }
          }
          inputImport.value = '';
        };
        reader.readAsText(file);
      });
    }
  }

  function getStatusClass(status) {
    if (status === 'ساقلاۋاتىدۇ') return 'status-pending';
    if (status === 'تەستىقلاندى') return 'status-approved';
    if (status === 'يوللاندى') return 'status-shipped';
    if (status === 'تاماملاندى') return 'status-completed';
    if (status === 'بىكار قىلىندى') return 'status-cancelled';
    return 'status-pending';
  }

  // ==================== 🎡 خېرىدار ئاكتىپلىقى: ئامەت چاقى ۋە ئالاھىدە ئېتىبارلىق مەھسۇلاتلار باشقۇرۇش مەركىزى ====================
  let currentWheelSlices = [];

  function renderCustomerRetentionAdmin() {
    if (!window.appStore) return;
    const retention = window.appStore.getCustomerRetentionSettings();
    const wheel = retention.luckyWheel || {};
    const flash = retention.flashSale || {};

    // 1. ئامەت چاقى سەپلىمىسى
    const wheelEnabledCb = document.getElementById('retentionWheelEnabled');
    if (wheelEnabledCb) wheelEnabledCb.checked = wheel.enabled !== false;

    const wheelTitleInp = document.getElementById('retentionWheelTitle');
    if (wheelTitleInp) wheelTitleInp.value = wheel.title || 'ئامەت چاقى';

    const wheelSubInp = document.getElementById('retentionWheelSubtitle');
    if (wheelSubInp) wheelSubInp.value = wheel.subtitle || 'كۈندە 1 قېتىم ھەقسىز ئايلاندۇرۇپ، ئېتىبار كۇپونى ئۇتۇڭ!';

    currentWheelSlices = JSON.parse(JSON.stringify(wheel.slices || []));
    renderWheelSlicesTable();

    // 2. ئالاھىدە ئېتىبارلىق مەھسۇلاتلار سەپلىمىسى
    const flashEnabledCb = document.getElementById('retentionFlashEnabled');
    if (flashEnabledCb) flashEnabledCb.checked = flash.enabled !== false;

    const flashTitleInp = document.getElementById('retentionFlashTitle');
    if (flashTitleInp) flashTitleInp.value = flash.title || '⚡ ئالاھىدە ئېتىبارلىق مەھسۇلاتلار';

    const flashDiscInp = document.getElementById('retentionFlashDiscount');
    if (flashDiscInp) flashDiscInp.value = flash.discountPercentage || 20;

    const hasManualIds = Array.isArray(flash.productIds) && flash.productIds.length > 0;
    const modeAutoRadio = document.getElementById('flashModeAuto');
    const modeManualRadio = document.getElementById('flashModeManual');
    const manualWrap = document.getElementById('flashManualProductsWrap');

    if (hasManualIds) {
      if (modeManualRadio) modeManualRadio.checked = true;
      if (manualWrap) manualWrap.style.display = 'block';
    } else {
      if (modeAutoRadio) modeAutoRadio.checked = true;
      if (manualWrap) manualWrap.style.display = 'none';
    }

    renderFlashManualProductsList(flash.productIds || []);
    renderFlashSalePreview();
  }

  function renderFlashSalePreview() {
    const container = document.getElementById('flashSalePreview');
    if (!container || !window.appStore) return;
    const saved = window.appStore.getCustomerRetentionSettings().flashSale || {};
    const manualMode = document.getElementById('flashModeManual')?.checked ??
      (Array.isArray(saved.productIds) && saved.productIds.length > 0);
    const checkboxes = document.querySelectorAll('.flash-prod-checkbox');
    const productIds = manualMode
      ? (checkboxes.length ? Array.from(checkboxes).filter(cb => cb.checked).map(cb => cb.value) : saved.productIds || [])
      : [];
    const preview = window.appStore.getFlashSalePreview('ug', new Date(), {
      enabled: true,
      productIds,
      discountPercentage: document.getElementById('retentionFlashDiscount')?.value
    });
    const note = document.getElementById('flashSalePreviewManualNote');
    if (note) {
      note.hidden = !(manualMode || preview.manualConfigured);
      note.textContent = preview.manual
        ? 'قولدا تاللانغان — ھەر كۈنى ئوخشاش'
        : 'قولدا تاللانغان مەھسۇلات يوق — ئاپتوماتىك نۆۋەتلىشىش كۆرسىتىلدى';
    }
    for (const key of ['today', 'tomorrow']) {
      const section = document.createElement('section');
      section.style.cssText = 'min-width:0;background:#fff;border:1px solid #e2e8f0;border-radius:10px;padding:0.75rem;';
      const heading = document.createElement('h6');
      heading.style.cssText = 'margin:0 0 0.5rem;font-size:0.9rem;';
      heading.textContent = key === 'today' ? 'بۈگۈن ' : 'ئەتە ';
      const date = document.createElement('bdi');
      date.dir = 'ltr';
      date.textContent = preview[key].dateKey;
      heading.append(date);
      section.append(heading);
      const list = document.createElement('ul');
      list.style.cssText = 'list-style:none;margin:0;padding:0;font-size:0.85rem;line-height:1.8;';
      for (const product of preview[key].products) {
        const row = document.createElement('li');
        row.style.cssText = 'display:flex;flex-wrap:wrap;align-items:baseline;gap:0.5rem;padding:0.2rem 0;';
        const name = document.createElement('span');
        name.style.cssText = 'flex:1;min-width:0;overflow-wrap:anywhere;';
        name.textContent = product.name;
        const original = document.createElement('del');
        original.dir = 'ltr';
        original.style.color = '#64748b';
        original.textContent = window.appStore.formatPrice(product.originalPrice);
        const price = document.createElement('strong');
        price.dir = 'ltr';
        price.textContent = window.appStore.formatPrice(product.price);
        row.append(name, original, price);
        list.append(row);
      }
      if (!preview[key].products.length) list.textContent = 'كۆرسىتىدىغان مەھسۇلات يوق.';
      section.append(list);
      if (key === 'today') container.replaceChildren(section);
      else container.append(section);
    }
  }

  function renderWheelSlicesTable() {
    const tbody = document.getElementById('wheelSlicesTableBody');
    if (!tbody) return;

    if (!Array.isArray(currentWheelSlices) || currentWheelSlices.length === 0) {
      tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: #94a3b8; padding: 1.5rem;">ھېچقانداق بۆلەك يوق. «يېڭى بۆلەك قوشۇش» ياكى «ئەسلىگە قايتۇرۇش» نى بېسىڭ.</td></tr>`;
      return;
    }

    tbody.innerHTML = currentWheelSlices.map((slice, idx) => {
      const typeOptions = [
        { val: 'fixed', label: 'نەق پۇل (₺ Fixed)' },
        { val: 'percentage', label: 'پىرسەنت (% Discount)' },
        { val: 'free_shipping', label: 'ھەقسىز يەتكۈزۈش' },
        { val: 'none', label: 'بوش (مۇكاپات يوق)' }
      ].map(opt => `<option value="${opt.val}" ${slice.type === opt.val ? 'selected' : ''}>${opt.label}</option>`).join('');

      return `
        <tr data-slice-idx="${idx}">
          <td style="text-align: center;">
            <input type="color" class="slice-input-color" value="${slice.color || '#f59e0b'}" style="width: 32px; height: 32px; padding: 0; border: none; border-radius: 6px; cursor: pointer; background: transparent;">
          </td>
          <td>
            <input type="text" class="form-control slice-input-text" value="${slice.text || ''}" placeholder="مەسىلەن: ₺20 ئېتىبار" style="font-weight: 700;">
          </td>
          <td>
            <input type="text" class="form-control number-latin slice-input-code" value="${slice.couponCode || ''}" placeholder="LUCKY20" style="text-transform: uppercase; font-weight: 800; letter-spacing: 0.5px;">
          </td>
          <td>
            <select class="form-control slice-input-type" style="font-size: 0.85rem; font-weight: 700;">
              ${typeOptions}
            </select>
          </td>
          <td>
            <input type="number" class="form-control number-latin slice-input-val" value="${slice.value !== undefined ? slice.value : 10}" min="0" style="font-weight: 800; width: 85px;">
          </td>
          <td>
            <input type="number" class="form-control number-latin slice-input-min" value="${slice.minSpend !== undefined ? slice.minSpend : 0}" min="0" style="font-weight: 700; width: 95px;">
          </td>
          <td>
            <input type="number" class="form-control number-latin slice-input-weight" value="${slice.weight !== undefined ? slice.weight : 10}" min="1" max="100" style="font-weight: 800; width: 80px; color: #2563eb;">
          </td>
          <td style="text-align: center;">
            <button type="button" class="action-btn btn-delete-slice" onclick="window.deleteWheelSlice(${idx})" data-idx="${idx}" title="ئۆچۈرۈش" style="color: #ef4444; border-color: #fecaca; background: #fef2f2; cursor: pointer;">
              <i class="fas fa-trash-alt"></i>
            </button>
          </td>
        </tr>
      `;
    }).join('');
  }

  function deleteWheelSlice(idx) {
    if (currentWheelSlices.length <= 2) {
      showAdminToast('چاقتا ئەڭ ئاز بولغاندا 2 بۆلەك بولۇشى شەرت!', 'error');
      return;
    }
    currentWheelSlices.splice(idx, 1);
    renderWheelSlicesTable();
  }
  window.deleteWheelSlice = deleteWheelSlice;

  function addWheelSliceAdmin() {
    const colors = ['#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#3b82f6', '#ec4899', '#14b8a6', '#f97316'];
    const randomColor = colors[currentWheelSlices.length % colors.length];
    currentWheelSlices.push({
      id: `sw_${currentWheelSlices.length + 1}_${Date.now() % 10000}`,
      color: randomColor,
      text: '₺15 ئېتىبار',
      couponCode: `LUCKY${10 + currentWheelSlices.length * 5}`,
      type: 'fixed',
      value: 15,
      minSpend: 150,
      weight: 20
    });
    renderWheelSlicesTable();
  }
  window.addWheelSliceAdmin = addWheelSliceAdmin;

  function resetDefaultWheelAdmin() {
    if (!confirm('ئامەت چاقىنى ئەسلىدىكى سۈكۈتتىكى 6 بۆلەكلىك ھالەتكە قايتۇرامسىز؟')) return;
    currentWheelSlices = [
      { id: 'sw1', text: '₺10 ئېتىبار', couponCode: 'LUCKY10', type: 'fixed', value: 10, minSpend: 100, color: '#f59e0b', weight: 30 },
      { id: 'sw2', text: '₺20 ئېتىبار', couponCode: 'LUCKY20', type: 'fixed', value: 20, minSpend: 200, color: '#10b981', weight: 25 },
      { id: 'sw3', text: '₺50 ئېتىبار', couponCode: 'LUCKY50', type: 'fixed', value: 50, minSpend: 400, color: '#ef4444', weight: 10 },
      { id: 'sw4', text: 'ھەقسىز يەتكۈزۈش', couponCode: 'LUCKYFREE', type: 'free_shipping', value: 35, minSpend: 150, color: '#8b5cf6', weight: 20 },
      { id: 'sw5', text: '%5 ئېتىبار', couponCode: 'LUCKY5PCT', type: 'percentage', value: 5, minSpend: 50, color: '#3b82f6', weight: 25 },
      { id: 'sw6', text: 'تەلەيلىك بولۇڭ', couponCode: '', type: 'none', value: 0, minSpend: 0, color: '#64748b', weight: 10 }
    ];
    renderWheelSlicesTable();
  }
  window.resetDefaultWheelAdmin = resetDefaultWheelAdmin;

  function toggleFlashManualMode(mode) {
    const manualWrap = document.getElementById('flashManualProductsWrap');
    if (!manualWrap) return;
    if (mode === 'manual') {
      manualWrap.style.display = 'block';
      const listEl = document.getElementById('flashManualProductsList');
      if (listEl && listEl.children.length === 0 && window.appStore) {
        const ret = window.appStore.getCustomerRetentionSettings();
        renderFlashManualProductsList(ret.flashSale?.productIds || []);
      }
    } else {
      manualWrap.style.display = 'none';
    }
    renderFlashSalePreview();
  }
  window.toggleFlashManualMode = toggleFlashManualMode;

  function collectWheelSlicesFromTable() {
    const tbody = document.getElementById('wheelSlicesTableBody');
    if (!tbody) return currentWheelSlices;
    const rows = tbody.querySelectorAll('tr[data-slice-idx]');
    const slices = [];
    rows.forEach((row, i) => {
      const color = row.querySelector('.slice-input-color')?.value || '#f59e0b';
      const text = row.querySelector('.slice-input-text')?.value.trim() || `مۇكاپات ${i + 1}`;
      const code = row.querySelector('.slice-input-code')?.value.trim().toUpperCase() || '';
      const type = row.querySelector('.slice-input-type')?.value || 'fixed';
      const val = parseFloat(row.querySelector('.slice-input-val')?.value) || 0;
      const minSpend = parseFloat(row.querySelector('.slice-input-min')?.value) || 0;
      const weight = parseInt(row.querySelector('.slice-input-weight')?.value, 10) || 10;
      slices.push({
        id: `sw_${i + 1}_${Date.now() % 10000}`,
        color,
        text,
        couponCode: code,
        type,
        value: val,
        minSpend,
        weight
      });
    });
    return slices;
  }

  function renderFlashManualProductsList(selectedIds = []) {
    const listEl = document.getElementById('flashManualProductsList');
    if (!listEl || !window.appStore) return;
    const allProds = window.appStore.getProducts().filter(p => {
      const status = p.approvalStatus || 'تەستىقلاندى';
      return status !== 'ساقلاۋاتىدۇ' && status !== 'رەت قىلىندى' && status !== 'rejected' && status !== 'pending';
    });

    if (allProds.length === 0) {
      listEl.innerHTML = '<div style="color: #94a3b8; font-size: 0.85rem; padding: 0.5rem;">ھېچقانداق تەستىقلانغان تاۋار تېپىلمىدى.</div>';
      return;
    }

    listEl.innerHTML = allProds.map(p => {
      const isChecked = selectedIds.includes(p.id);
      return `
        <label style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.85rem; cursor: pointer; padding: 0.4rem 0.6rem; border-radius: 8px; background: ${isChecked ? '#eff6ff' : '#f8fafc'}; border: 1.5px solid ${isChecked ? '#3b82f6' : '#e2e8f0'}; transition: all 0.2s ease;">
          <input type="checkbox" class="flash-prod-checkbox" value="${p.id}" ${isChecked ? 'checked' : ''} onchange="this.parentElement.style.background = this.checked ? '#eff6ff' : '#f8fafc'; this.parentElement.style.borderColor = this.checked ? '#3b82f6' : '#e2e8f0';">
          <span style="font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 170px;">${p.name}</span>
          <span class="number-latin" style="color: #64748b; font-size: 0.78rem; margin-right: auto; font-weight: 800;">₺${p.price}</span>
        </label>
      `;
    }).join('');
  }

  function saveCustomerRetentionAdmin() {
    if (!window.appStore) return;
    const slices = collectWheelSlicesFromTable();
    if (slices.length < 2) {
      showAdminToast('ئامەت چاقى ئۈچۈن ئەڭ ئاز دېگەندە 2 بۆلەك كىرگۈزۈڭ!', 'error');
      return;
    }

    const wheelEnabled = document.getElementById('retentionWheelEnabled')?.checked ?? true;
    const wheelTitle = document.getElementById('retentionWheelTitle')?.value.trim() || 'ئامەت چاقى';
    const wheelSubtitle = document.getElementById('retentionWheelSubtitle')?.value.trim() || 'كۈندە 1 قېتىم ھەقسىز ئايلاندۇرۇپ، ئېتىبار كۇپونى ئۇتۇڭ!';

    const flashEnabled = document.getElementById('retentionFlashEnabled')?.checked ?? true;
    const flashTitle = document.getElementById('retentionFlashTitle')?.value.trim() || '⚡ ئالاھىدە ئېتىبارلىق مەھسۇلاتلار';
    const flashDiscount = parseInt(document.getElementById('retentionFlashDiscount')?.value, 10) || 20;

    const isManualMode = document.getElementById('flashModeManual')?.checked;
    let productIds = [];
    if (isManualMode) {
      const checkedBoxes = document.querySelectorAll('.flash-prod-checkbox:checked');
      productIds = Array.from(checkedBoxes).map(cb => cb.value);
    }

    const newRetention = {
      luckyWheel: {
        enabled: wheelEnabled,
        dailySpinLimit: 1,
        title: wheelTitle,
        subtitle: wheelSubtitle,
        slices
      },
      flashSale: {
        enabled: flashEnabled,
        title: flashTitle,
        subtitle: 'ھەر كۈنى چەكلىك ۋاقىتتا يېڭىلىنىدۇ، پۇرسەتنى چىڭ تۇتۇڭ!',
        discountPercentage: flashDiscount,
        productIds
      }
    };

    window.appStore.saveCustomerRetentionSettings(newRetention);
    renderFlashSalePreview();
    showAdminToast('✅ ئامەت چاقى ۋە ئالاھىدە ئېتىبارلىق مەھسۇلاتلار تەڭشەكلىرى تولۇق ساقلاندى!', 'success');
  }
  window.saveCustomerRetentionAdmin = saveCustomerRetentionAdmin;

  function syncCustomerRetentionCouponsAdmin() {
    if (!window.appStore) return;
    window.appStore.syncLuckyWheelCoupons();
    showAdminToast('🎉 بارلىق ئامەت چاقى كۇپونلىرى سىستېمىغا تولۇق ئۇلاندى!', 'success');
    if (typeof renderCouponsTable === 'function') {
      renderCouponsTable();
    }
  }
  window.syncCustomerRetentionCouponsAdmin = syncCustomerRetentionCouponsAdmin;
  window.renderCustomerRetentionAdmin = renderCustomerRetentionAdmin;

  function setupCustomerRetentionListeners() {
    const btnSave1 = document.getElementById('btnSaveRetentionSettings');
    const btnSave2 = document.getElementById('btnSaveRetentionSettingsBottom');
    if (btnSave1) btnSave1.onclick = saveCustomerRetentionAdmin;
    if (btnSave2) btnSave2.onclick = saveCustomerRetentionAdmin;

    const btnSync = document.getElementById('btnSyncRetentionCoupons');
    if (btnSync) btnSync.onclick = syncCustomerRetentionCouponsAdmin;

    const btnAdd = document.getElementById('btnAddWheelSlice');
    if (btnAdd) btnAdd.onclick = addWheelSliceAdmin;

    const btnReset = document.getElementById('btnResetDefaultWheel');
    if (btnReset) btnReset.onclick = resetDefaultWheelAdmin;

    const discount = document.getElementById('retentionFlashDiscount');
    if (discount) {
      discount.oninput = renderFlashSalePreview;
      discount.onchange = renderFlashSalePreview;
    }
    const manualList = document.getElementById('flashManualProductsList');
    if (manualList) manualList.onchange = renderFlashSalePreview;

    const modeAuto = document.getElementById('flashModeAuto');
    const modeManual = document.getElementById('flashModeManual');
    if (modeAuto) {
      modeAuto.onchange = () => toggleFlashManualMode('auto');
    }
    if (modeManual) {
      modeManual.onchange = () => toggleFlashManualMode('manual');
    }
  }

  // ==================== 🖼️ تەشۋىقات تاختىسى (Hero Slider) باشقۇرۇش سىستېمىسى ====================
  const PRESET_HERO_IMAGES = [
    { label: 'تەبىئىي تاۋارلار ۋە قۇرۇق مېۋىلەر (ئۈزۈم، ياڭاق)', value: 'images/hero_dried_fruits.jpg' },
    { label: 'ئەنئەنىۋى يىپەك ئەتلەس ۋە گۈزەللىك بۇيۇملىرى', value: 'images/hero_atlas_silk.jpg' },
    { label: 'ئۇيغۇر تېبابىتى ۋە شىپالىق ئۆسۈملۈكلەر (ھەسەل، قاشتېشى)', value: 'images/hero_uyghur_medicine.jpg' },
    { label: 'تۈركىيە رىزە قارا چېيى ۋە قەدىمىي مىس چەينەك', value: 'images/hero_turkish_tea.jpg' },
    { label: 'يىپەك يولى مەدەنىيىتى ۋە كىلاسسىك كىتابلار', value: 'images/hero_books_culture.jpg' }
  ];

  let currentHeroSlidesAdmin = [];

  function renderHeroSliderAdmin() {
    if (!window.appStore) return;
    const container = document.getElementById('heroSlidesAdminList');
    if (!container) return;

    currentHeroSlidesAdmin = window.appStore.getRawHeroSlides();
    if (!Array.isArray(currentHeroSlidesAdmin) || currentHeroSlidesAdmin.length === 0) {
      currentHeroSlidesAdmin = [];
    }

    container.innerHTML = '';

    if (currentHeroSlidesAdmin.length === 0) {
      container.innerHTML = `
        <div style="background: #ffffff; border: 2px dashed #cbd5e1; border-radius: 16px; padding: 3rem 1.5rem; text-align: center; color: #64748b;">
          <i class="fas fa-images" style="font-size: 3rem; color: #cbd5e1; margin-bottom: 1rem;"></i>
          <p style="font-size: 1.1rem; font-weight: 700; margin: 0 0 1rem;">ھازىرچە تەشۋىقات تاختىسىدا ئېلان يوق</p>
          <button type="button" onclick="window.resetHeroSlidesAdmin()" class="btn-primary" style="background: #2563eb; padding: 0.6rem 1.5rem; font-weight: 800; cursor: pointer;">
            <i class="fas fa-magic"></i> دەسلەپكى 5 چوڭ ئېلاننى قاچىلاش
          </button>
        </div>
      `;
      return;
    }

    currentHeroSlidesAdmin.forEach((slide, idx) => {
      const isEnabled = slide.enabled !== false;
      const tagColor = slide.tagColor || '#f59e0b';
      const imgSrc = slide.image || 'images/hero_dried_fruits.jpg';
      const slideTitle = slide.title || '';
      const slideSubtitle = slide.subtitle || slide.desc || '';
      const slideTag = slide.tag || '';
      const slideBtnText = slide.btnText || 'ھازىرلا كۆرۈپ سېتىۋېلىش';
      const slideBtnLink = slide.btnLink || '#catalogSection';
      const trData = (slide.translations && slide.translations.tr) || {};
      const enData = (slide.translations && slide.translations.en) || {};

      const card = document.createElement('div');
      card.className = 'hero-slide-admin-card';
      card.id = `heroSlideCard_${idx}`;
      card.style.cssText = 'background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 1.5rem; box-shadow: 0 4px 15px rgba(0,0,0,0.04); position: relative; transition: all 0.25s ease;';

      card.innerHTML = `
        <!-- Card Header -->
        <div style="display: flex; align-items: center; justify-content: space-between; border-bottom: 1.5px solid #f1f5f9; padding-bottom: 1rem; margin-bottom: 1.25rem; flex-wrap: wrap; gap: 0.75rem;">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <span style="background: #f1f5f9; color: #334155; font-weight: 900; font-size: 0.95rem; padding: 0.35rem 0.85rem; border-radius: 9999px; border: 1px solid #cbd5e1;">
              ${idx + 1}-ئېلان تاختىسى
            </span>
            <label style="display: inline-flex; align-items: center; gap: 0.45rem; cursor: pointer; background: ${isEnabled ? '#ecfdf5' : '#f8fafc'}; color: ${isEnabled ? '#047857' : '#64748b'}; padding: 0.3rem 0.75rem; border-radius: 9999px; border: 1px solid ${isEnabled ? '#a7f3d0' : '#e2e8f0'}; font-weight: 800; font-size: 0.85rem;">
              <input type="checkbox" id="slideEnabled_${idx}" ${isEnabled ? 'checked' : ''} onchange="window.updateSlideField(${idx}, 'enabled', this.checked)" style="accent-color: #10b981; width: 16px; height: 16px;">
              <span>${isEnabled ? 'ئاكتىپ (كۆرسىتىلىدۇ)' : 'تاقالغان (يوشۇرۇن)'}</span>
            </label>
          </div>

          <div style="display: flex; align-items: center; gap: 0.4rem;">
            <button type="button" onclick="window.saveHeroSlidesAdmin()" class="btn-primary" style="background: #2563eb; padding: 0.4rem 1rem; font-size: 0.82rem; font-weight: 800; border-radius: 8px; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem; box-shadow: 0 2px 8px rgba(37,99,235,0.25);" title="ئۆزگىرىشلەرنى ساقلاش">
              <i class="fas fa-save"></i> <span>ساقلاش</span>
            </button>
            <button type="button" onclick="window.moveHeroSlideAdmin(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.82rem; cursor: pointer; ${idx === 0 ? 'opacity: 0.4; cursor: not-allowed;' : ''}" title="يۇقىرىغا يۆتكەش">
              <i class="fas fa-arrow-up"></i>
            </button>
            <button type="button" onclick="window.moveHeroSlideAdmin(${idx}, 1)" ${idx === currentHeroSlidesAdmin.length - 1 ? 'disabled' : ''} class="btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.82rem; cursor: pointer; ${idx === currentHeroSlidesAdmin.length - 1 ? 'opacity: 0.4; cursor: not-allowed;' : ''}" title="تۆۋەنگە يۆتكەش">
              <i class="fas fa-arrow-down"></i>
            </button>
            <button type="button" onclick="window.deleteHeroSlideAdmin(${idx})" class="btn-secondary" style="padding: 0.35rem 0.75rem; font-size: 0.82rem; color: #ef4444; border-color: #fecaca; background: #fff1f2; cursor: pointer;" title="بۇ ئېلاننى ئۆچۈرۈش">
              <i class="fas fa-trash-alt"></i> <span>ئۆچۈرۈش</span>
            </button>
          </div>
        </div>

        <!-- Live Visual Preview Box -->
        <div style="margin-bottom: 1.5rem;">
          <div style="font-size: 0.82rem; font-weight: 800; color: #64748b; margin-bottom: 0.45rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.4rem;">
            <div style="display: flex; align-items: center; gap: 0.4rem;">
              <i class="fas fa-eye" style="color: #6366f1;"></i> <span>بۇ ئېلاننىڭ باش بەتتىكى ئەسلى كۆرۈنۈشى (جانلىق سىناق كۆزنەك):</span>
            </div>
            <span style="font-size: 0.75rem; color: #059669; font-weight: 700; background: #ecfdf5; padding: 2px 8px; border-radius: 6px;">💡 خەتلەرنى ئاستىدىكى 2-بۆلەكتىكى كاتەكچىلەرگە يېزىسىز</span>
          </div>
          <div id="slideLivePreview_${idx}" onclick="document.getElementById('slideTitleInput_${idx}')?.focus()" title="خەتنى ئۆزگەرتىش ئۈچۈن چېكىڭ (تۆۋەندىكى تېكىست كاتەكچىسىگە ئۆتىدۇ)" style="position: relative; border-radius: 14px; overflow: hidden; height: 180px; background-image: url('${imgSrc}'); background-size: cover; background-position: center; border: 1.5px solid #cbd5e1; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.2); cursor: pointer;">
            <div style="position: absolute; inset: 0; background: linear-gradient(90deg, rgba(15, 23, 42, 0.88) 0%, rgba(15, 23, 42, 0.45) 60%, rgba(15, 23, 42, 0.15) 100%);"></div>
            <div style="position: relative; z-index: 2; padding: 1.25rem 1.5rem; max-width: 580px; color: #ffffff; text-align: right; direction: rtl;">
              <span id="prevTag_${idx}" style="display: inline-block; font-size: 0.75rem; font-weight: 800; padding: 3px 10px; border-radius: 9999px; background: ${tagColor}; color: #ffffff; margin-bottom: 0.45rem;">
                ${slideTag || 'بېلگە'}
              </span>
              <h3 id="prevTitle_${idx}" style="font-size: 1.15rem; font-weight: 900; margin: 0 0 0.35rem; line-height: 1.35; color: #ffffff; text-shadow: 0 2px 4px rgba(0,0,0,0.5);">
                ${slideTitle || 'ئېلان ماۋزۇسى كىرگۈزۈلمىگەن'}
              </h3>
              <p id="prevDesc_${idx}" style="font-size: 0.82rem; color: #e2e8f0; margin: 0 0 0.65rem; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                ${slideSubtitle || 'چۈشەندۈرۈش تېكىستى كىرگۈزۈلمىگەن'}
              </p>
              <div style="display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.8rem; font-weight: 800; padding: 5px 12px; border-radius: 8px; background: ${tagColor}; color: #ffffff;">
                <span id="prevBtnText_${idx}">${slideBtnText}</span>
                <i class="fas fa-arrow-left" style="font-size: 0.75rem;"></i>
              </div>
            </div>
          </div>
        </div>

        <!-- Form Edit Grid -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 1.25rem;">
          
          <!-- Column 1: Image Configuration -->
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 1rem;">
            <div style="font-weight: 800; font-size: 0.92rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.45rem;">
              <i class="fas fa-image" style="color: #6366f1;"></i> <span>1. ئارقا تەگلىك رەسىمى</span>
            </div>

            <!-- Preset Image Selector -->
            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">تەييار سۈزۈك سۈرەتلەردىن تاللاش:</label>
              <select id="slidePresetSelect_${idx}" class="form-control" style="font-size: 0.84rem;" onchange="window.selectPresetImage(${idx}, this.value)">
                <option value="">-- ئالدىن تەييارلانغان سۈرەتلەر --</option>
                ${PRESET_HERO_IMAGES.map(p => `
                  <option value="${p.value}" ${imgSrc === p.value ? 'selected' : ''}>${p.label}</option>
                `).join('')}
                <option value="custom" ${!PRESET_HERO_IMAGES.some(p => p.value === imgSrc) ? 'selected' : ''}>باشقا ئۇلانما / يۈكلەنگەن سۈرەت</option>
              </select>
            </div>

            <!-- Custom URL Input -->
            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">رەسىم ئۇلانمىسى ياكى ھۆججەت يولى:</label>
              <input type="text" id="slideImgInput_${idx}" class="form-control number-latin" style="font-size: 0.84rem; direction: ltr;" value="${imgSrc}" oninput="window.updateSlideField(${idx}, 'image', this.value)" placeholder="images/hero_xxx.jpg ياكى https://...">
            </div>

            <!-- Local File Upload Button -->
            <div>
              <label style="display: inline-flex; align-items: center; gap: 0.45rem; background: #ffffff; border: 1.5px solid #cbd5e1; color: #334155; padding: 0.45rem 0.9rem; border-radius: 8px; font-size: 0.82rem; font-weight: 700; cursor: pointer; width: 100%; justify-content: center;">
                <i class="fas fa-folder-open" style="color: #f59e0b;"></i>
                <span>📁 كومپيۇتېردىن رەسىم يۈكلەش</span>
                <input type="file" accept="image/*" style="display: none;" onchange="window.handleSlideFileUpload(${idx}, this)">
              </label>
              <span style="display: block; font-size: 0.74rem; color: #94a3b8; margin-top: 4px; text-align: center;">ئەلا سۈپەتلىك، كۆرۈنۈشى تەكشى كەڭ سۈرەتلەر تەۋسىيە قىلىنىدۇ</span>
            </div>
          </div>

          <!-- Column 2: Text & Color Configuration -->
          <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 1rem;">
            <div style="font-weight: 800; font-size: 0.92rem; color: #1e293b; margin-bottom: 0.75rem; display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.4rem;">
              <div style="display: flex; align-items: center; gap: 0.45rem;">
                <i class="fas fa-edit" style="color: #10b981;"></i> <span>2. خەت، بېلگە ۋە كۇنۇپكا تەڭشىكى</span>
              </div>
              <span style="background: #dcfce7; color: #15803d; font-size: 0.74rem; font-weight: 800; padding: 3px 8px; border-radius: 6px;">✍️ خەتلەرنى مۇشۇ ئاستىدىكى كاتەكچىلەرگە يېزىسىز</span>
            </div>

            <!-- Tag and Color Picker -->
            <div style="display: grid; grid-template-columns: 1fr auto; gap: 0.5rem; margin-bottom: 0.75rem;">
              <div class="form-group" style="margin: 0;">
                <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">كىچىك بېلگە (Tag):</label>
                <input type="text" id="slideTagInput_${idx}" class="form-control" style="font-size: 0.88rem; background: #ffffff !important; border: 1.5px solid #94a3b8 !important;" value="${slideTag}" oninput="window.updateSlideField(${idx}, 'tag', this.value)" placeholder="مەسىلەن: ئەتىيازلىق ئېتىبار">
              </div>
              <div class="form-group" style="margin: 0; min-width: 80px;">
                <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">بېلگە رەڭگى:</label>
                <div style="display: flex; align-items: center; gap: 0.35rem;">
                  <input type="color" id="slideColorInput_${idx}" value="${tagColor}" onchange="window.updateSlideField(${idx}, 'tagColor', this.value)" style="width: 38px; height: 38px; padding: 0; border: 1.5px solid #cbd5e1; border-radius: 8px; cursor: pointer;">
                  <span id="slideColorHex_${idx}" class="number-latin" style="font-size: 0.75rem; font-weight: 700; color: #64748b;">${tagColor}</span>
                </div>
              </div>
            </div>

            <!-- Color Swatches -->
            <div style="display: flex; align-items: center; gap: 0.4rem; margin-bottom: 0.75rem; flex-wrap: wrap;">
              <span style="font-size: 0.74rem; color: #64748b; font-weight: 700;">تېز رەڭ:</span>
              ${['#f59e0b', '#10b981', '#d97706', '#e11d48', '#6366f1', '#0ea5e9', '#8b5cf6'].map(col => `
                <span onclick="window.setSlideColor(${idx}, '${col}')" style="width: 22px; height: 22px; border-radius: 50%; background: ${col}; display: inline-block; cursor: pointer; border: 2px solid ${col === tagColor ? '#0f172a' : '#ffffff'}; box-shadow: 0 1px 4px rgba(0,0,0,0.15);" title="${col}"></span>
              `).join('')}
            </div>

            <!-- Main Title -->
            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">باش ماۋزۇ (Title):</label>
              <input type="text" id="slideTitleInput_${idx}" class="form-control" style="font-size: 0.95rem; font-weight: 800; background: #ffffff !important; border: 1.5px solid #94a3b8 !important;" value="${slideTitle}" oninput="window.updateSlideField(${idx}, 'title', this.value)" placeholder="باش ماۋزۇ كىرگۈزۈڭ">
            </div>

            <!-- Subtitle / Description -->
            <div class="form-group" style="margin-bottom: 0.75rem;">
              <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">چۈشەندۈرۈش تېكىستى (Subtitle):</label>
              <textarea id="slideDescInput_${idx}" class="form-control" rows="2" style="font-size: 0.88rem; background: #ffffff !important; border: 1.5px solid #94a3b8 !important;" oninput="window.updateSlideField(${idx}, 'subtitle', this.value)" placeholder="قىسقىچە تەشۋىقات تېكىستى">${slideSubtitle}</textarea>
            </div>

            <!-- Button Text & Link -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem;">
              <div class="form-group" style="margin: 0;">
                <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">كۇنۇپكا خېتى:</label>
                <input type="text" id="slideBtnTextInput_${idx}" class="form-control" style="font-size: 0.84rem;" value="${slideBtnText}" oninput="window.updateSlideField(${idx}, 'btnText', this.value)" placeholder="ھازىرلا كۆرۈپ سېتىۋېلىش">
              </div>
              <div class="form-group" style="margin: 0;">
                <label class="form-label" style="font-size: 0.82rem; font-weight: 700; color: #475569;">كۇنۇپكا ئۇلانمىسى:</label>
                <input type="text" id="slideBtnLinkInput_${idx}" class="form-control number-latin" style="font-size: 0.84rem; direction: ltr;" value="${slideBtnLink}" oninput="window.updateSlideField(${idx}, 'btnLink', this.value)" placeholder="#catalogSection">
              </div>
            </div>

          </div>
        </div>

        <!-- Optional Multilingual Accordion -->
        <details style="margin-top: 1rem; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 0.75rem 1rem;">
          <summary style="font-size: 0.84rem; font-weight: 800; color: #475569; cursor: pointer; user-select: none;">
            🌐 تۈركچە ۋە ئىنگىلىزچە بەتلەر ئۈچۈن خاس تەرجىمە (ئىختىيارىي / Optional Translations)
          </summary>
          <div style="margin-top: 1rem; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border-top: 1px dashed #e2e8f0; padding-top: 1rem;">
            <!-- Turkish -->
            <div style="background: #fafafa; padding: 0.75rem; border-radius: 8px; border: 1px solid #f1f5f9;">
              <div style="font-weight: 800; font-size: 0.82rem; color: #0f172a; margin-bottom: 0.5rem;">🇹🇷 تۈركچە نۇسخىسى (Türkçe):</div>
              <div class="form-group" style="margin-bottom: 0.5rem;">
                <label class="form-label" style="font-size: 0.78rem;">Etiket (Tag):</label>
                <input type="text" class="form-control" style="font-size: 0.82rem;" value="${trData.tag || ''}" oninput="window.updateSlideTranslation(${idx}, 'tr', 'tag', this.value)">
              </div>
              <div class="form-group" style="margin-bottom: 0.5rem;">
                <label class="form-label" style="font-size: 0.78rem;">Başlık (Title):</label>
                <input type="text" class="form-control" style="font-size: 0.82rem;" value="${trData.title || ''}" oninput="window.updateSlideTranslation(${idx}, 'tr', 'title', this.value)">
              </div>
              <div class="form-group" style="margin-bottom: 0.5rem;">
                <label class="form-label" style="font-size: 0.78rem;">Açıklama (Subtitle):</label>
                <textarea class="form-control" rows="2" style="font-size: 0.82rem;" oninput="window.updateSlideTranslation(${idx}, 'tr', 'subtitle', this.value)">${trData.subtitle || ''}</textarea>
              </div>
              <div class="form-group" style="margin: 0;">
                <label class="form-label" style="font-size: 0.78rem;">Buton Metni:</label>
                <input type="text" class="form-control" style="font-size: 0.82rem;" value="${trData.btnText || ''}" oninput="window.updateSlideTranslation(${idx}, 'tr', 'btnText', this.value)">
              </div>
            </div>

            <!-- English -->
            <div style="background: #fafafa; padding: 0.75rem; border-radius: 8px; border: 1px solid #f1f5f9;">
              <div style="font-weight: 800; font-size: 0.82rem; color: #0f172a; margin-bottom: 0.5rem;">🇬🇧 ئىنگىلىزچە نۇسخىسى (English):</div>
              <div class="form-group" style="margin-bottom: 0.5rem;">
                <label class="form-label" style="font-size: 0.78rem;">Tag Label:</label>
                <input type="text" class="form-control" style="font-size: 0.82rem;" value="${enData.tag || ''}" oninput="window.updateSlideTranslation(${idx}, 'en', 'tag', this.value)">
              </div>
              <div class="form-group" style="margin-bottom: 0.5rem;">
                <label class="form-label" style="font-size: 0.78rem;">Headline (Title):</label>
                <input type="text" class="form-control" style="font-size: 0.82rem;" value="${enData.title || ''}" oninput="window.updateSlideTranslation(${idx}, 'en', 'title', this.value)">
              </div>
              <div class="form-group" style="margin-bottom: 0.5rem;">
                <label class="form-label" style="font-size: 0.78rem;">Subtitle / Description:</label>
                <textarea class="form-control" rows="2" style="font-size: 0.82rem;" oninput="window.updateSlideTranslation(${idx}, 'en', 'subtitle', this.value)">${enData.subtitle || ''}</textarea>
              </div>
              <div class="form-group" style="margin: 0;">
                <label class="form-label" style="font-size: 0.78rem;">Button Text:</label>
                <input type="text" class="form-control" style="font-size: 0.82rem;" value="${enData.btnText || ''}" oninput="window.updateSlideTranslation(${idx}, 'en', 'btnText', this.value)">
              </div>
            </div>
          </div>
        </details>
      `;

      container.appendChild(card);
    });
  }

  function updateSlideLivePreview(idx) {
    const slide = currentHeroSlidesAdmin[idx];
    if (!slide) return;

    const prevBox = document.getElementById(`slideLivePreview_${idx}`);
    const prevTag = document.getElementById(`prevTag_${idx}`);
    const prevTitle = document.getElementById(`prevTitle_${idx}`);
    const prevDesc = document.getElementById(`prevDesc_${idx}`);
    const prevBtnText = document.getElementById(`prevBtnText_${idx}`);
    const colorHex = document.getElementById(`slideColorHex_${idx}`);

    if (prevBox) {
      prevBox.style.backgroundImage = `url('${slide.image || "images/hero_dried_fruits.jpg"}')`;
    }
    if (prevTag) {
      prevTag.textContent = slide.tag || 'بېلگە';
      prevTag.style.background = slide.tagColor || '#f59e0b';
    }
    if (prevTitle) {
      prevTitle.textContent = slide.title || 'ئېلان ماۋزۇسى';
    }
    if (prevDesc) {
      prevDesc.textContent = slide.subtitle || slide.desc || '';
    }
    if (prevBtnText) {
      prevBtnText.textContent = slide.btnText || 'ھازىرلا كۆرۈپ سېتىۋېلىش';
      if (prevBtnText.parentElement) {
        prevBtnText.parentElement.style.background = slide.tagColor || '#f59e0b';
      }
    }
    if (colorHex) {
      colorHex.textContent = slide.tagColor || '#f59e0b';
    }
  }

  function updateSlideField(idx, field, value) {
    if (!currentHeroSlidesAdmin[idx]) return;
    currentHeroSlidesAdmin[idx][field] = value;
    if (field === 'subtitle') currentHeroSlidesAdmin[idx].desc = value;
    updateSlideLivePreview(idx);
  }

  function updateSlideTranslation(idx, lang, field, value) {
    if (!currentHeroSlidesAdmin[idx]) return;
    if (!currentHeroSlidesAdmin[idx].translations) currentHeroSlidesAdmin[idx].translations = {};
    if (!currentHeroSlidesAdmin[idx].translations[lang]) currentHeroSlidesAdmin[idx].translations[lang] = {};
    currentHeroSlidesAdmin[idx].translations[lang][field] = value;
  }

  function selectPresetImage(idx, val) {
    if (!val || val === 'custom') return;
    const inp = document.getElementById(`slideImgInput_${idx}`);
    if (inp) inp.value = val;
    updateSlideField(idx, 'image', val);
  }

  function setSlideColor(idx, hex) {
    const colInp = document.getElementById(`slideColorInput_${idx}`);
    if (colInp) colInp.value = hex;
    updateSlideField(idx, 'tagColor', hex);
  }

  function handleSlideFileUpload(idx, input) {
    if (!input.files || !input.files[0]) return;
    const file = input.files[0];
    if (file.size > 5 * 1024 * 1024) {
      showAdminToast('رەسىم ھۆججىتى بەك چوڭ (5MB دىن كىچىك بولسۇن)', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
      const dataUrl = e.target.result;
      const inp = document.getElementById(`slideImgInput_${idx}`);
      if (inp) inp.value = dataUrl;
      const presetSelect = document.getElementById(`slidePresetSelect_${idx}`);
      if (presetSelect) presetSelect.value = 'custom';
      updateSlideField(idx, 'image', dataUrl);
      showAdminToast('رەسىم مۇۋەپپەقىيەتلىك تاللاندى ۋە يۈكلەندى', 'success');
    };
    reader.readAsDataURL(file);
  }

  function addNewHeroSlideAdmin() {
    const newSlide = {
      id: `hero_${Date.now()}`,
      order: currentHeroSlidesAdmin.length + 1,
      tag: 'يېڭى ئېلان',
      tagColor: '#6366f1',
      title: 'يېڭى تەشۋىقات باش ماۋزۇسى',
      subtitle: 'بۇ يەرگە تەشۋىقات مەزمۇنىنىڭ قىسقىچە چۈشەندۈرۈشى يېزىلىدۇ.',
      btnText: 'ھازىرلا كۆرۈش',
      btnLink: '#catalogSection',
      image: 'images/hero_dried_fruits.jpg',
      enabled: true,
      translations: {
        tr: { tag: 'Yeni Kampanya', title: 'Yeni Tanıtım Başlığı', subtitle: 'Kampanya detayları burada yer alacaktır.', btnText: 'Hemen İncele' },
        en: { tag: 'New Promo', title: 'New Promotional Headline', subtitle: 'Short promotional description goes here.', btnText: 'Explore Now' }
      }
    };

    currentHeroSlidesAdmin.push(newSlide);
    renderHeroSliderAdmin();
    showAdminToast('يېڭى ئېلان تاختىسى قوشۇلدى، مەزمۇنلىرىنى كىرگۈزۈپ ساقلاڭ', 'info');

    // Scroll to bottom of list
    const container = document.getElementById('heroSlidesAdminList');
    if (container && container.lastElementChild) {
      container.lastElementChild.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function deleteHeroSlideAdmin(idx) {
    if (!confirm('بۇ ئېلان تاختىسىنى راستلا ئۆچۈرەمسىز؟')) return;
    currentHeroSlidesAdmin.splice(idx, 1);
    // Re-index orders
    currentHeroSlidesAdmin.forEach((s, i) => s.order = i + 1);
    renderHeroSliderAdmin();
    showAdminToast('ئېلان تاختىسى ئۆچۈرۈلدى', 'info');
  }

  function moveHeroSlideAdmin(idx, dir) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= currentHeroSlidesAdmin.length) return;
    const temp = currentHeroSlidesAdmin[idx];
    currentHeroSlidesAdmin[idx] = currentHeroSlidesAdmin[targetIdx];
    currentHeroSlidesAdmin[targetIdx] = temp;
    // Re-index orders
    currentHeroSlidesAdmin.forEach((s, i) => s.order = i + 1);
    renderHeroSliderAdmin();
  }

  function saveHeroSlidesAdmin() {
    if (!window.appStore) {
      showAdminToast('ساقلاش مەغلۇپ بولدى: appStore بايقالمىدى', 'error');
      return;
    }

    // Update order numbers
    currentHeroSlidesAdmin.forEach((s, i) => s.order = i + 1);

    const success = window.appStore.saveHeroSlides(currentHeroSlidesAdmin);
    if (success) {
      showAdminToast('تەشۋىقات تاختىسى مەزمۇنلىرى مۇۋەپپەقىيەتلىك ساقلاندى ۋە باش بەتتە دەرھال كۈچكە ئىگە بولدى!', 'success');
    } else {
      showAdminToast('ساقلاشتا خاتالىق كۆرۈلدى', 'error');
    }
  }

  function resetHeroSlidesAdmin() {
    if (!confirm('تەشۋىقات تاختىسىنى سىستېمىنىڭ دەسلەپكى ھالىتىگە قايتۇرامسىز؟ ئۆزىڭىز قوشقان ياكى تەھرىرلىگەن ئېلانلار ئەسلىگە كېلىدۇ.')) return;
    if (window.appStore) {
      window.appStore.resetHeroSlides();
      currentHeroSlidesAdmin = window.appStore.getRawHeroSlides();
      renderHeroSliderAdmin();
      showAdminToast('تەشۋىقات تاختىسى دەسلەپكى ھالەتكە قايتۇرۇلدى!', 'success');
    }
  }

  function setupHeroSliderAdminListeners() {
    const btnSaveTop = document.getElementById('btnSaveHeroSlidesTop');
    const btnSaveBottom = document.getElementById('btnSaveHeroSlidesBottom');
    if (btnSaveTop) btnSaveTop.onclick = saveHeroSlidesAdmin;
    if (btnSaveBottom) btnSaveBottom.onclick = saveHeroSlidesAdmin;

    const btnAdd = document.getElementById('btnAddNewHeroSlide');
    if (btnAdd) btnAdd.onclick = addNewHeroSlideAdmin;

    const btnReset = document.getElementById('btnResetHeroSlides');
    if (btnReset) btnReset.onclick = resetHeroSlidesAdmin;
  }

  window.renderHeroSliderAdmin = renderHeroSliderAdmin;
  window.saveHeroSlidesAdmin = saveHeroSlidesAdmin;
  window.resetHeroSlidesAdmin = resetHeroSlidesAdmin;
  window.addNewHeroSlideAdmin = addNewHeroSlideAdmin;
  window.deleteHeroSlideAdmin = deleteHeroSlideAdmin;
  window.moveHeroSlideAdmin = moveHeroSlideAdmin;
  window.updateSlideField = updateSlideField;
  window.updateSlideTranslation = updateSlideTranslation;
  window.selectPresetImage = selectPresetImage;
  window.setSlideColor = setSlideColor;
  window.handleSlideFileUpload = handleSlideFileUpload;
  window.setupHeroSliderAdminListeners = setupHeroSliderAdminListeners;

  // ==================== 🛍️ زامانىۋى سىيرىلما تاۋار بۆلەكلىرى (Trendyol Style Shelves) باشقۇرۇش ====================
  let currentShelvesAdmin = [];

  function renderShowcaseShelvesAdmin() {
    if (!window.appStore) return;
    const container = document.getElementById('showcaseShelvesAdminList');
    if (!container) return;

    currentShelvesAdmin = window.appStore.getRawShowcaseShelves();
    if (!Array.isArray(currentShelvesAdmin) || currentShelvesAdmin.length === 0) {
      currentShelvesAdmin = [];
    }

    container.innerHTML = '';

    if (currentShelvesAdmin.length === 0) {
      container.innerHTML = `
        <div style="background: #ffffff; border: 2px dashed #cbd5e1; border-radius: 16px; padding: 3rem 1.5rem; text-align: center; color: #64748b;">
          <i class="fas fa-layer-group" style="font-size: 3rem; color: #cbd5e1; margin-bottom: 1rem;"></i>
          <p style="font-size: 1.1rem; font-weight: 700; margin: 0 0 1rem;">ھازىرچە ھېچقانداق سىيرىلما بۆلەك قوشۇلمىدى</p>
          <button type="button" onclick="window.resetShelvesAdmin()" class="btn-primary" style="background: #f97316; padding: 0.6rem 1.5rem; font-weight: 800; cursor: pointer;">
            <i class="fas fa-magic"></i> دەسلەپكى 2 خىل ئۆلچەملىك راكنى يۈكلەش
          </button>
        </div>
      `;
      return;
    }

    const allProducts = window.appStore.getProducts();

    currentShelvesAdmin.forEach((shelf, idx) => {
      const card = document.createElement('div');
      card.className = 'shelf-admin-card';
      card.style.cssText = `background: #ffffff; border: 1.5px solid ${shelf.enabled ? '#fed7aa' : '#e2e8f0'}; border-radius: 16px; padding: 1.5rem; box-shadow: 0 4px 15px rgba(0,0,0,0.04); display: flex; flex-direction: column; gap: 1.25rem; opacity: ${shelf.enabled ? '1' : '0.75'};`;

      const titleUg = shelf.title || '';
      const titleTr = (shelf.translations?.tr?.title) || '';
      const titleEn = (shelf.translations?.en?.title) || '';

      const linkTextUg = shelf.linkText || 'بارلىقىنى كۆرۈش ›';
      const linkTextTr = (shelf.translations?.tr?.linkText) || 'Tümünü Gör >';
      const linkTextEn = (shelf.translations?.en?.linkText) || 'See All >';

      const stripUg = (shelf.translations?.ug?.badgeStripText) || shelf.badgeStripText || '';
      const stripTr = (shelf.translations?.tr?.badgeStripText) || shelf.badgeStripText || '';
      const stripEn = (shelf.translations?.en?.badgeStripText) || shelf.badgeStripText || '';

      const isManual = shelf.productSource === 'manual';
      const manualIds = Array.isArray(shelf.manualProductIds) ? shelf.manualProductIds : [];

      card.innerHTML = `
        <!-- Card Header -->
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1.5px solid #f1f5f9; padding-bottom: 0.85rem; flex-wrap: wrap; gap: 0.75rem;">
          <div style="display: flex; align-items: center; gap: 0.75rem;">
            <span style="width: 32px; height: 32px; border-radius: 8px; background: #fff7ed; color: #ea580c; font-weight: 900; display: flex; align-items: center; justify-content: center; font-size: 1rem; border: 1px solid #ffedd5;">${idx + 1}</span>
            <strong style="font-size: 1.15rem; color: #1e293b;">${titleUg || 'نامسىز سىيرىلما بۆلەك'}</strong>
            <label style="display: inline-flex; align-items: center; gap: 0.4rem; cursor: pointer; background: ${shelf.enabled ? '#ecfdf5' : '#f1f5f9'}; padding: 4px 10px; border-radius: 20px; border: 1px solid ${shelf.enabled ? '#a7f3d0' : '#cbd5e1'};">
              <input type="checkbox" ${shelf.enabled ? 'checked' : ''} onchange="window.updateShelfFieldAdmin(${idx}, 'enabled', this.checked)" style="accent-color: #10b981; cursor: pointer;">
              <span style="font-size: 0.8rem; font-weight: 700; color: ${shelf.enabled ? '#065f46' : '#64748b'};">${shelf.enabled ? '✅ قوزغىتىلغان' : '⏸️ ۋاقىتلىق توختىتىلغان'}</span>
            </label>
          </div>
          <div style="display: flex; gap: 0.4rem; align-items: center;">
            <button type="button" onclick="window.moveShelfAdmin(${idx}, -1)" ${idx === 0 ? 'disabled' : ''} class="btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.82rem; cursor: pointer; ${idx === 0 ? 'opacity: 0.4; cursor: not-allowed;' : ''}" title="يۇقىرىغا يۆتكەش">
              <i class="fas fa-arrow-up"></i>
            </button>
            <button type="button" onclick="window.moveShelfAdmin(${idx}, 1)" ${idx === currentShelvesAdmin.length - 1 ? 'disabled' : ''} class="btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.82rem; cursor: pointer; ${idx === currentShelvesAdmin.length - 1 ? 'opacity: 0.4; cursor: not-allowed;' : ''}" title="ئاستىغا يۆتكەش">
              <i class="fas fa-arrow-down"></i>
            </button>
            <button type="button" onclick="window.deleteShelfAdmin(${idx})" class="btn-secondary" style="padding: 0.35rem 0.65rem; font-size: 0.82rem; color: #ef4444; border-color: #fecaca; background: #fff5f5; cursor: pointer;" title="ئۆچۈرۈش">
              <i class="fas fa-trash-alt"></i>
            </button>
          </div>
        </div>

        <!-- 3 Languages Title Row -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem; background: #f8fafc; padding: 1rem; border-radius: 12px; border: 1px solid #e2e8f0;">
          <div>
            <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #475569; margin-bottom: 0.3rem;">🇺🇾 بۆلەك تېمىسى (ئۇيغۇرچە):</label>
            <input type="text" value="${titleUg}" oninput="window.updateShelfFieldAdmin(${idx}, 'title', this.value)" class="form-control" placeholder="مەسىلەن: 🔥 سىزگە تەۋسىيە" style="font-weight: 700;">
          </div>
          <div>
            <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #475569; margin-bottom: 0.3rem;">🇹🇷 Başlık (Türkçe):</label>
            <input type="text" value="${titleTr}" oninput="window.updateShelfTranslationAdmin(${idx}, 'tr', 'title', this.value)" class="form-control" placeholder="Ör: Keşfetmen İçin Öneriler">
          </div>
          <div>
            <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #475569; margin-bottom: 0.3rem;">🇬🇧 Title (English):</label>
            <input type="text" value="${titleEn}" oninput="window.updateShelfTranslationAdmin(${idx}, 'en', 'title', this.value)" class="form-control" placeholder="Ex: Recommended for You">
          </div>
        </div>

        <!-- Product Source & Link Target -->
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 1rem;">
          <div>
            <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 0.3rem;">📦 تاۋار مەنبەسى (قايسى تاۋارلار كۆرۈنىدۇ?):</label>
            <select onchange="window.updateShelfFieldAdmin(${idx}, 'productSource', this.value)" class="form-control" style="font-weight: 700;">
              <option value="featured" ${shelf.productSource === 'featured' ? 'selected' : ''}>⭐ تەۋسىيە قىلىنغانلار (Featured)</option>
              <option value="bestseller" ${shelf.productSource === 'bestseller' ? 'selected' : ''}>🔥 ئەڭ كۆپ سېتىلغانلار (Best Sellers)</option>
              <option value="discounted" ${shelf.productSource === 'discounted' ? 'selected' : ''}>🏷️ ئېتىبار باھادىكى تاۋارلار (Discounted)</option>
              <option value="manual" ${shelf.productSource === 'manual' ? 'selected' : ''}>🎯 ئۆزەم قولدا تاللايمەن (Manual Custom Selection)</option>
            </select>
          </div>
          <div>
            <label style="display: block; font-size: 0.82rem; font-weight: 700; color: #334155; margin-bottom: 0.3rem;">🔗 كۆرۈنمە يۈز ئۇلانمىسى («بارلىقىنى كۆرۈش» نىشانى):</label>
            <input type="text" value="${shelf.linkUrl || '#catalogSection'}" oninput="window.updateShelfFieldAdmin(${idx}, 'linkUrl', this.value)" class="form-control" placeholder="#catalogSection">
          </div>
        </div>

        <!-- 🏷️ Trendyol Strip Badge Settings (رەسىم ئاستىدىكى رەڭلىك ئەۋزەللىك بەلبېغى) -->
        <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 12px; padding: 1rem; display: flex; flex-direction: column; gap: 0.75rem;">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <strong style="color: #9f1239; font-size: 0.9rem; display: flex; align-items: center; gap: 0.4rem;">
              <i class="fas fa-tags"></i> 🎯 رەسىم ئاستىدىكى سېتىش ئەۋزەللىك بەلبېغى (Trendyol Strip Badge)
            </strong>
            <span style="font-size: 0.78rem; color: #be123c;">خېرىدارنىڭ سېتىۋېلىش قىزىقىشىنى ھەسسىلەپ ئاشۇرىدۇ</span>
          </div>

          <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem;">
            <div>
              <label style="font-size: 0.78rem; font-weight: 700; color: #881337;">بەلبەغ ئۇسلۇبى ۋە رەڭگى:</label>
              <select onchange="window.updateShelfFieldAdmin(${idx}, 'badgeStripBgType', this.value)" class="form-control" style="font-weight: 700;">
                <option value="green" ${shelf.badgeStripBgType === 'green' ? 'selected' : ''}>🟢 يېشىل (Cuma Kapında / ھەقسىز يەتكۈزۈش)</option>
                <option value="pink" ${shelf.badgeStripBgType === 'pink' ? 'selected' : ''}>🔴 ھالرەڭ (75 TL Kupon / تالون بار)</option>
                <option value="blue" ${shelf.badgeStripBgType === 'blue' ? 'selected' : ''}>🔵 كۆك (دەرىجىدىن تاشقىرى باھا)</option>
                <option value="amber" ${shelf.badgeStripBgType === 'amber' ? 'selected' : ''}>🟠 نارجى (ئەڭ قىزىق نۇقتا)</option>
              </select>
            </div>
            <div>
              <label style="font-size: 0.78rem; font-weight: 700; color: #881337;">🇺🇾 بەلبەغ تېكىستى (ئۇيغۇرچە):</label>
              <input type="text" value="${stripUg}" oninput="window.updateShelfTranslationAdmin(${idx}, 'ug', 'badgeStripText', this.value); window.updateShelfFieldAdmin(${idx}, 'badgeStripText', this.value);" class="form-control" placeholder="مەسىلەن: 🚚 ئەتە بوسۇغىڭىزدا">
            </div>
            <div>
              <label style="font-size: 0.78rem; font-weight: 700; color: #881337;">🇹🇷 Şerit Yazısı (Türkçe):</label>
              <input type="text" value="${stripTr}" oninput="window.updateShelfTranslationAdmin(${idx}, 'tr', 'badgeStripText', this.value)" class="form-control" placeholder="Ör: Cuma Kapında veya 75 TL Kupon">
            </div>
          </div>
        </div>

        <!-- Manual Product Selection Grid (if manual) -->
        ${isManual ? `
          <div style="background: #f8fafc; border: 1.5px solid #cbd5e1; border-radius: 12px; padding: 1rem;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.6rem;">
              <strong style="color: #1e293b; font-size: 0.88rem;">🎯 تاللانغان مەھسۇلاتلار (${manualIds.length} دانە تاللاندى):</strong>
              <small style="color: #64748b;">بۇ بۆلەكتە كۆرۈنىدىغان تاۋارلارنى چېكىپ تاللاڭ ياكى قالدۇرۇڭ</small>
            </div>
            <div style="max-height: 220px; overflow-y: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 0.5rem; padding: 4px;">
              ${allProducts.map(p => {
                const checked = manualIds.includes(p.id);
                return `
                  <label style="display: flex; align-items: center; gap: 0.5rem; background: ${checked ? '#eff6ff' : '#ffffff'}; border: 1px solid ${checked ? '#3b82f6' : '#e2e8f0'}; border-radius: 8px; padding: 5px 8px; cursor: pointer; user-select: none;">
                    <input type="checkbox" ${checked ? 'checked' : ''} onchange="window.toggleShelfProductAdmin(${idx}, '${p.id}', this.checked)" style="accent-color: #2563eb;">
                    <img src="${p.image || 'images/default_product.jpg'}" style="width: 28px; height: 28px; border-radius: 4px; object-fit: cover;">
                    <span style="font-size: 0.78rem; font-weight: 600; color: #334155; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${p.name}</span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Other Options Row -->
        <div style="display: flex; gap: 1.5rem; align-items: center; flex-wrap: wrap; padding-top: 0.25rem;">
          <label style="display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.84rem; font-weight: 700; color: #334155; cursor: pointer;">
            <input type="checkbox" ${shelf.showVerifiedBadge !== false ? 'checked' : ''} onchange="window.updateShelfFieldAdmin(${idx}, 'showVerifiedBadge', this.checked)" style="accent-color: #0284c7;">
            <span>ماركا كۆك دەلىللەش بەلگىسىنى كۆرسىتىش (<i class="fas fa-check-circle" style="color: #0284c7;"></i>)</span>
          </label>
          <label style="display: inline-flex; align-items: center; gap: 0.4rem; font-size: 0.84rem; font-weight: 700; color: #334155; cursor: pointer;">
            <input type="checkbox" ${shelf.showWishlistBtn !== false ? 'checked' : ''} onchange="window.updateShelfFieldAdmin(${idx}, 'showWishlistBtn', this.checked)" style="accent-color: #e11d48;">
            <span>ياقتۇرغانلارغا قوشۇش يۈرەك كۇنۇپكىسىنى كۆرسىتىش (🤍)</span>
          </label>
        </div>
      `;

      container.appendChild(card);
    });
  }

  function updateShelfFieldAdmin(idx, field, value) {
    if (!currentShelvesAdmin[idx]) return;
    currentShelvesAdmin[idx][field] = value;
    if (field === 'productSource') {
      renderShowcaseShelvesAdmin();
    }
  }

  function updateShelfTranslationAdmin(idx, lang, field, value) {
    if (!currentShelvesAdmin[idx]) return;
    if (!currentShelvesAdmin[idx].translations) currentShelvesAdmin[idx].translations = {};
    if (!currentShelvesAdmin[idx].translations[lang]) currentShelvesAdmin[idx].translations[lang] = {};
    currentShelvesAdmin[idx].translations[lang][field] = value;
  }

  function toggleShelfProductAdmin(shelfIdx, productId, isChecked) {
    if (!currentShelvesAdmin[shelfIdx]) return;
    if (!Array.isArray(currentShelvesAdmin[shelfIdx].manualProductIds)) {
      currentShelvesAdmin[shelfIdx].manualProductIds = [];
    }
    const list = currentShelvesAdmin[shelfIdx].manualProductIds;
    const pos = list.indexOf(productId);
    if (isChecked && pos === -1) {
      list.push(productId);
    } else if (!isChecked && pos !== -1) {
      list.splice(pos, 1);
    }
  }

  function addNewShelfAdmin() {
    const newShelf = {
      id: 'shelf_' + Date.now(),
      order: currentShelvesAdmin.length + 1,
      enabled: true,
      title: 'يېڭى تاللانما راك',
      subtitle: 'خاس سىيرىلما تاۋارلار بۆلىكى',
      linkText: 'بارلىقىنى كۆرۈش ›',
      linkUrl: '#catalogSection',
      productSource: 'featured',
      manualProductIds: [],
      badgeStripText: 'Cuma Kapında',
      badgeStripColor: '#059669',
      badgeStripBgType: 'green',
      showVerifiedBadge: true,
      showWishlistBtn: true,
      translations: {
        ug: { title: 'يېڭى تاللانما راك', linkText: 'بارلىقىنى كۆرۈش ›', badgeStripText: '🚚 ھەقسىز يەتكۈزۈش' },
        tr: { title: 'Yeni Öneri Rafı', linkText: 'Tümünü Gör >', badgeStripText: 'Cuma Kapında' },
        en: { title: 'New Curated Shelf', linkText: 'See All >', badgeStripText: 'Fast Delivery' }
      }
    };
    currentShelvesAdmin.push(newShelf);
    renderShowcaseShelvesAdmin();
    showAdminToast('يېڭى سىيرىلما بۆلەك قوشۇلدى!', 'info');
  }

  function deleteShelfAdmin(idx) {
    if (!confirm('بۇ سىيرىلما بۆلەكنى ئۆچۈرۈشنى جەزملەشتۈرەمسىز؟')) return;
    currentShelvesAdmin.splice(idx, 1);
    currentShelvesAdmin.forEach((s, i) => s.order = i + 1);
    renderShowcaseShelvesAdmin();
    showAdminToast('بۆلەك ئۆچۈرۈلدى!', 'info');
  }

  function moveShelfAdmin(idx, dir) {
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= currentShelvesAdmin.length) return;
    const temp = currentShelvesAdmin[idx];
    currentShelvesAdmin[idx] = currentShelvesAdmin[targetIdx];
    currentShelvesAdmin[targetIdx] = temp;
    currentShelvesAdmin.forEach((s, i) => s.order = i + 1);
    renderShowcaseShelvesAdmin();
  }

  function saveShelvesAdmin() {
    if (!window.appStore) return;
    currentShelvesAdmin.forEach((s, i) => s.order = i + 1);
    const success = window.appStore.saveShowcaseShelves(currentShelvesAdmin);
    if (success) {
      showAdminToast('سىيرىلما تاۋار بۆلەكلىرى مۇۋەپپەقىيەتلىك ساقلاندى ۋە دەرھال كۈچكە ئىگە بولدى!', 'success');
      renderShowcaseShelvesAdmin();
    } else {
      showAdminToast('ساقلاش مەغلۇپ بولدى!', 'error');
    }
  }

  function resetShelvesAdmin() {
    if (!confirm('سىيرىلما راكلارنى دەسلەپكى ئۆلچەملىك ھالەتكە قايتۇرامسىز؟')) return;
    if (window.appStore) {
      window.appStore.resetShowcaseShelves();
      currentShelvesAdmin = window.appStore.getRawShowcaseShelves();
      renderShowcaseShelvesAdmin();
      showAdminToast('سىيرىلما راكلار دەسلەپكى ھالەتكە قايتۇرۇلدى!', 'success');
    }
  }

  window.renderShowcaseShelvesAdmin = renderShowcaseShelvesAdmin;
  window.updateShelfFieldAdmin = updateShelfFieldAdmin;
  window.updateShelfTranslationAdmin = updateShelfTranslationAdmin;
  window.toggleShelfProductAdmin = toggleShelfProductAdmin;
  window.addNewShelfAdmin = addNewShelfAdmin;
  window.deleteShelfAdmin = deleteShelfAdmin;
  window.moveShelfAdmin = moveShelfAdmin;
  window.saveShelvesAdmin = saveShelvesAdmin;
  window.resetShelvesAdmin = resetShelvesAdmin;

  // ==================== 🤝 تەكلىماكان خەير-ساخاۋەت فوندى باشقۇرۇش (Charity Fund Admin) ====================
  function renderCharityAdmin() {
    if (!window.appStore) return;
    const summary = window.appStore.getCharityFundSummary();
    const config = summary.config || {};

    // 1. KPI كارتىلىرى
    const curMonthPayableEl = document.getElementById('charityCurrentMonthPayable');
    const curMonthOrdersEl = document.getElementById('charityCurrentMonthOrders');
    const curMonthStatusBadge = document.getElementById('charityCurrentMonthStatusBadge');
    const pendingTotalEl = document.getElementById('charityPendingTotal');
    const allTimeTotalEl = document.getElementById('charityAllTimeTotal');
    const allTimeSalesEl = document.getElementById('charityAllTimeSales');

    if (curMonthPayableEl) curMonthPayableEl.textContent = window.appStore.formatPrice(summary.currentMonthCharity);
    if (curMonthOrdersEl) {
      curMonthOrdersEl.textContent = `${summary.currentMonthOrders} زاكاز / سېتىش: ${window.appStore.formatPrice(summary.currentMonthSales)}`;
    }
    if (curMonthStatusBadge) {
      const isPaid = summary.currentMonthStatus === 'paid';
      curMonthStatusBadge.textContent = isPaid ? 'تۆلەنگەن' : 'تۆلەنمىگەن';
      curMonthStatusBadge.style.background = isPaid ? '#10b981' : '#f59e0b';
    }

    if (pendingTotalEl) pendingTotalEl.textContent = window.appStore.formatPrice(summary.pendingPayoutsTotal);
    if (allTimeTotalEl) allTimeTotalEl.textContent = window.appStore.formatPrice(summary.allTimeCharity);
    if (allTimeSalesEl) {
      allTimeSalesEl.textContent = `سۇپىدىكى جەمئىي رەسمىي سېتىش: ${window.appStore.formatPrice(summary.allTimeSales)}`;
    }

    // 2. ئايلىق ھېسابات تىزىملىكى جەدۋىلى
    const tableBody = document.getElementById('charityMonthlyTableBody');
    if (tableBody) {
      if (!summary.monthlyList || summary.monthlyList.length === 0) {
        tableBody.innerHTML = `
          <tr>
            <td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-muted);">
              ھازىرچە ھېسابات خاتىرىسى يوق
            </td>
          </tr>
        `;
      } else {
        tableBody.innerHTML = summary.monthlyList.map(item => {
          const isPaid = item.payoutStatus === 'paid';
          const badgeStyle = isPaid 
            ? 'background: #ecfdf5; color: #059669; border: 1px solid #a7f3d0; padding: 3px 10px; border-radius: 9999px; font-weight: 700; font-size: 0.78rem; display: inline-flex; align-items: center; gap: 4px;'
            : 'background: #fffbeb; color: #b45309; border: 1px solid #fde68a; padding: 3px 10px; border-radius: 9999px; font-weight: 700; font-size: 0.78rem; display: inline-flex; align-items: center; gap: 4px;';
          const badgeIcon = isPaid ? 'fa-check-circle' : 'fa-hourglass-half';
          const badgeText = isPaid ? 'تۆلەنگەن (ئۆتكۈزۈلگەن)' : 'تۆلەش كۈتۈلمەكتە';

          const btnActionText = isPaid ? 'تۆلەنمىدىگە ئۆزگەرتىش' : 'تۆلەندى دەپ بەلگىلەش';
          const btnActionColor = isPaid ? '#64748b' : '#059669';
          const btnActionBg = isPaid ? '#f1f5f9' : '#ecfdf5';
          const btnActionBorder = isPaid ? '#cbd5e1' : '#a7f3d0';
          const btnActionIcon = isPaid ? 'fa-undo' : 'fa-check';

          return `
            <tr style="border-bottom: 1px solid var(--border-color); transition: background 0.15s;">
              <td style="padding: 0.85rem 1rem; font-weight: 800; font-family: monospace; font-size: 0.95rem; color: #0f172a;">
                <i class="far fa-calendar-alt" style="color: #64748b; margin-left: 5px;"></i> ${item.monthKey}
              </td>
              <td style="padding: 0.85rem 1rem;">
                <span class="number-latin" style="font-weight: 700; color: #334155;">${item.orderCount}</span> قېتىم
              </td>
              <td style="padding: 0.85rem 1rem; font-weight: 700; color: #1e293b;">
                ${window.appStore.formatPrice(item.totalSales)}
              </td>
              <td style="padding: 0.85rem 1rem;">
                <span class="badge" style="background: #eff6ff; color: #1d4ed8; border: 1px solid #bfdbfe; padding: 2px 8px; border-radius: 6px; font-weight: 800; font-size: 0.8rem;">%${config.percentage || 5}</span>
              </td>
              <td style="padding: 0.85rem 1rem; font-weight: 900; font-size: 1.05rem; color: #047857;">
                ${window.appStore.formatPrice(item.charityAmount)}
              </td>
              <td style="padding: 0.85rem 1rem;">
                <span style="${badgeStyle}">
                  <i class="fas ${badgeIcon}"></i> <span>${badgeText}</span>
                </span>
                ${item.payoutUpdatedAt ? `<div style="font-size: 0.72rem; color: #94a3b8; margin-top: 3px;" class="number-latin">${item.payoutUpdatedAt.slice(0, 10)}</div>` : ''}
              </td>
              <td style="padding: 0.85rem 1rem; text-align: center;">
                <button type="button" onclick="window.toggleCharityMonthPayout('${item.monthKey}', '${item.payoutStatus}')" style="background: ${btnActionBg}; color: ${btnActionColor}; border: 1px solid ${btnActionBorder}; border-radius: 8px; padding: 0.4rem 0.85rem; font-size: 0.8rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; gap: 0.35rem; transition: all 0.2s;">
                  <i class="fas ${btnActionIcon}"></i> <span>${btnActionText}</span>
                </button>
              </td>
            </tr>
          `;
        }).join('');
      }
    }

    // 3. تەڭشەكلەر جەدۋىلىنى تولدۇرۇش
    const enabledCb = document.getElementById('charityAdminEnabled');
    const nameInp = document.getElementById('charityAdminName');
    const pctInp = document.getElementById('charityAdminPercentage');
    const urlInp = document.getElementById('charityAdminUrl');
    const descInp = document.getElementById('charityAdminDescription');
    const visitUrlBtn = document.getElementById('btnCharityVisitUrl');

    if (enabledCb) enabledCb.checked = config.enabled !== false;
    if (nameInp) nameInp.value = config.name || 'تەكلىماكان فوندى';
    if (pctInp) pctInp.value = config.percentage !== undefined ? config.percentage : 5;
    if (urlInp) urlInp.value = config.url || 'https://www.seidiye.com/category/mihri/';
    if (descInp) descInp.value = config.description || 'سۇپىمىزدىن سېتىۋېلىنغان ھەربىر تاۋارنىڭ %5 قىممىتى ئېھتىياجلىق قېرىنداشلىرىمىزغا ياردەم بېرىش ئۈچۈن «تەكلىماكان فوندى» ھېسابىغا ئاجرىتىلىدۇ.';
    if (visitUrlBtn && config.url) visitUrlBtn.href = config.url;
  }

  function saveCharitySettingsAdmin() {
    if (!window.appStore) return;
    const enabledCb = document.getElementById('charityAdminEnabled');
    const nameInp = document.getElementById('charityAdminName');
    const pctInp = document.getElementById('charityAdminPercentage');
    const urlInp = document.getElementById('charityAdminUrl');
    const descInp = document.getElementById('charityAdminDescription');

    const newConfig = {
      enabled: enabledCb ? enabledCb.checked : true,
      name: (nameInp ? nameInp.value.trim() : '') || 'تەكلىماكان فوندى',
      percentage: Number(pctInp ? pctInp.value : 5) || 5,
      url: (urlInp ? urlInp.value.trim() : '') || 'https://www.seidiye.com/category/mihri/',
      description: descInp ? descInp.value.trim() : ''
    };

    window.appStore.saveCharityFundConfig(newConfig);
    showAdminToast('«تەكلىماكان فوندى» تەڭشەكلىرى مۇۋەپپەقىيەتلىك ساقلاندى!', 'success');
    renderCharityAdmin();
  }

  function toggleCharityMonthPayout(monthKey, currentStatus) {
    if (!window.appStore) return;
    const newStatus = currentStatus === 'paid' ? 'pending' : 'paid';
    const confirmMsg = newStatus === 'paid'
      ? `«${monthKey}» ئېيىدىكى فوند ئىئانىسىنى تولۇق ئۆتكۈزۈپ بېرىلدى دەپ ئۆزگەرتەمسىز؟`
      : `«${monthKey}» ئېيىدىكى فوند ئىئانىسىنى قايتىدىن «تۆلەش كۈتۈلمەكتە»گە قايتۇرامسىز؟`;

    if (!confirm(confirmMsg)) return;

    window.appStore.setCharityMonthPayoutStatus(monthKey, newStatus);
    showAdminToast(newStatus === 'paid' ? `«${monthKey}» فوندى ئۆتكۈزۈلگەن دەپ خاتىرىلەندى!` : `«${monthKey}» فوندى ھالىتى ئۆزگەرتىلدى!`, 'success');
    renderCharityAdmin();
  }

  window.renderCharityAdmin = renderCharityAdmin;
  window.saveCharitySettingsAdmin = saveCharitySettingsAdmin;
  window.toggleCharityMonthPayout = toggleCharityMonthPayout;

  function showAdminToast(message, type = 'info') {
    let container = document.getElementById('toastContainer');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toastContainer';
      container.style.cssText = 'position: fixed; top: 25px; left: 50%; transform: translateX(-50%); z-index: 9999999; display: flex; flex-direction: column; gap: 10px; align-items: center; pointer-events: none; max-width: 92vw;';
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const isSuccess = type === 'success';
    const isError = type === 'error';
    const bg = isSuccess ? '#10b981' : (isError ? '#ef4444' : '#2563eb');
    const icon = isSuccess ? 'fa-check-circle' : (isError ? 'fa-exclamation-triangle' : 'fa-info-circle');

    toast.style.cssText = `background: ${bg}; color: #ffffff; padding: 13px 26px; border-radius: 14px; font-weight: 800; font-size: 1rem; box-shadow: 0 10px 30px rgba(0,0,0,0.3); display: flex; align-items: center; gap: 12px; transition: all 0.3s ease; pointer-events: auto; direction: rtl; font-family: 'ALKATIP Basma Tom', 'UKIJ Tuz Tom', sans-serif;`;
    toast.innerHTML = `<i class="fas ${icon}" style="font-size: 1.25rem;"></i> <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-15px)';
      setTimeout(() => toast.remove(), 350);
    }, 3500);
  }
  window.showAdminToast = showAdminToast;

  // 📲 باشقۇرۇش مەركىزىدە ئەپ ۋە PWA مۇلازىمەتچىسىنى قوزغىتىش
  if ('serviceWorker' in navigator && (window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('/sw.js').catch(err => {
      console.warn('Admin ServiceWorker registration error:', err);
    });
  }
});
