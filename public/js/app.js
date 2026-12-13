// KrishanaPredi Client Application Engine
(function() {
  'use strict';

  // Cached User Initialization from LocalStorage
  let cachedUser = null;
  try {
    const rawUser = localStorage.getItem('kp_user');
    if (rawUser) cachedUser = JSON.parse(rawUser);
  } catch (e) {}

  // State Management
  const state = {
    user: cachedUser,
    token: localStorage.getItem('kp_token') || null,
    selectedPlan: null,
    pendingRequestId: localStorage.getItem('kp_pending_req') || null,
    approvedKey: localStorage.getItem('kp_approved_key') || null,
    activatedPlan: JSON.parse(localStorage.getItem('kp_activated_plan') || 'null'),
    gameLinkData: JSON.parse(localStorage.getItem('kp_game_link') || 'null'),
    currentQrMode: 'dynamic', // 'dynamic' or 'official'
    qrData: null,
    pollingInterval: null
  };

  // Helper: Escape HTML strings
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // Handle Clean User Logout
  function handleLogout() {
    localStorage.removeItem('kp_token');
    localStorage.removeItem('kp_user');
    localStorage.removeItem('kp_activated_plan');
    localStorage.removeItem('kp_game_link');
    state.user = null;
    state.token = null;
    state.activatedPlan = null;
    state.gameLinkData = null;
    updateUserTag();
    updateNavVisibility();
    showToast('Logged out successfully', 'success');
    switchView('auth');
  }

  // DOM Elements
  const views = {
    auth: document.getElementById('authView'),
    plans: document.getElementById('plansView'),
    payment: document.getElementById('paymentView'),
    status: document.getElementById('statusView'),
    pasteKey: document.getElementById('pasteKeyView'),
    gameLink: document.getElementById('gameLinkView'),
    dashboard: document.getElementById('dashboardView'),
    wallet: document.getElementById('walletView')
  };

  const navBtns = {
    plans: document.getElementById('navPlansBtn'),
    key: document.getElementById('navKeyBtn'),
    game: document.getElementById('navGameBtn'),
    dash: document.getElementById('navDashBtn'),
    wallet: document.getElementById('navWalletBtn')
  };

  // Toast Notification Function (Single active toast, no stacking)
  let toastTimeout = null;
  function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    // Immediately clear any existing toasts to prevent multiple popups stacking
    container.innerHTML = '';
    if (toastTimeout) clearTimeout(toastTimeout);

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `
      <span style="color: ${type === 'error' ? 'var(--red-accent)' : 'var(--neon-green)'}; font-size: 1.1rem;">
        ${type === 'error' ? '✕' : '✓'}
      </span>
      <span>${message}</span>
    `;
    container.appendChild(toast);
    toastTimeout = setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateY(-10px)';
      setTimeout(() => toast.remove(), 250);
    }, 2500);
  }

  // Switch View (Enforces Login / Sign Up as mandatory 1st Page!)
  function switchView(viewName) {
    const isLoggedIn = !!(state.user && !state.user.isGuest);

    // If not logged in, user CANNOT access any protected views; must login/signup first!
    if (!isLoggedIn && viewName !== 'auth') {
      viewName = 'auth';
    }

    Object.keys(views).forEach(k => {
      if (views[k]) views[k].classList.remove('active');
    });

    if (views[viewName]) {
      views[viewName].classList.add('active');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Update bottom nav highlights
    Object.keys(navBtns).forEach(k => {
      if (navBtns[k]) navBtns[k].classList.remove('active');
    });

    if (viewName === 'plans' || viewName === 'payment') navBtns.plans?.classList.add('active');
    if (viewName === 'pasteKey' || viewName === 'status') navBtns.key?.classList.add('active');
    if (viewName === 'gameLink') navBtns.game?.classList.add('active');
    if (viewName === 'dashboard') navBtns.dash?.classList.add('active');
    if (viewName === 'wallet') navBtns.wallet?.classList.add('active');

    // Bottom nav bar is ONLY shown when user is logged in and not on auth view
    const bottomNav = document.getElementById('bottomNav');
    if (bottomNav) {
      bottomNav.style.display = (isLoggedIn && viewName !== 'auth') ? 'flex' : 'none';
    }
  }

  // Update User Status Tag in Header (Displays Logged-in Username + ✕ Logout Option)
  function updateUserTag() {
    const userPill = document.getElementById('userPill');
    const headerWalletPill = document.getElementById('headerWalletPill');
    if (!userPill) return;

    if (state.user && !state.user.isGuest && state.user.username) {
      if (headerWalletPill) {
        headerWalletPill.style.display = 'inline-flex';
        headerWalletPill.onclick = () => {
          loadWallet();
          switchView('wallet');
        };
      }

      userPill.className = 'user-status-pill logged-in';
      userPill.removeAttribute('role');
      userPill.title = `Logged in as ${state.user.username} (Click ✕ to logout)`;
      userPill.onclick = null;
      userPill.innerHTML = `
        <span class="user-avatar-dot"></span>
        <span class="pill-username" title="${escapeHtml(state.user.username)}">${escapeHtml(state.user.username)}</span>
        <button type="button" class="pill-close-btn" id="inlineLogoutBtn" title="Logout" aria-label="Logout">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      `;

      const inlineLogoutBtn = document.getElementById('inlineLogoutBtn');
      if (inlineLogoutBtn) {
        inlineLogoutBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleLogout();
        });
      }
    } else {
      if (headerWalletPill) headerWalletPill.style.display = 'none';

      userPill.className = 'user-status-pill is-guest';
      userPill.setAttribute('role', 'button');
      userPill.title = 'Click to Login or Sign Up';
      userPill.innerHTML = `
        <span class="user-avatar-dot is-guest-dot"></span>
        <span class="pill-username">Login / Sign Up</span>
      `;
      userPill.onclick = () => {
        switchView('auth');
      };
    }
  }

  // Check / Verify Active Session from Server
  async function checkAuth() {
    if (!state.token) return;
    try {
      const res = await fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${state.token}` }
      });
      const data = await res.json();
      if (data.success && data.user) {
        state.user = {
          id: data.user.id,
          username: data.user.username,
          isGuest: !!data.user.isGuest
        };
        localStorage.setItem('kp_user', JSON.stringify(state.user));
        updateUserTag();
      } else if (res.status === 401) {
        localStorage.removeItem('kp_token');
        localStorage.removeItem('kp_user');
        state.user = null;
        state.token = null;
        updateUserTag();
      }
    } catch (e) {
      console.warn('Session verification fallback', e);
    }
  }

  // Update Navigation Bar, Game Link, and Dashboard Visibility
  function updateNavVisibility() {
    const bottomNav = document.getElementById('bottomNav');
    const navGameBtn = document.getElementById('navGameBtn');
    const navDashBtn = document.getElementById('navDashBtn');
    const isLoggedIn = !!(state.user && !state.user.isGuest);

    // Hide entire bottom navigation when on Auth page or when not logged in
    if (bottomNav) {
      const isAuthActive = views.auth && views.auth.classList.contains('active');
      bottomNav.style.display = (isLoggedIn && !isAuthActive) ? 'flex' : 'none';
    }

    // Game Link is STRICTLY HIDDEN until valid key is activated
    if (state.activatedPlan) {
      if (navGameBtn) navGameBtn.style.display = 'flex';
      const badge = document.getElementById('activeKeyPlanBadge');
      if (badge) badge.textContent = `${state.activatedPlan.planName} (${state.activatedPlan.durationDays} Days)`;
    } else {
      if (navGameBtn) navGameBtn.style.display = 'none';
    }

    // Dashboard is STRICTLY HIDDEN until both key is activated AND game link submitted
    if (state.activatedPlan && state.gameLinkData) {
      if (navDashBtn) navDashBtn.style.display = 'flex';
      populateDashboard();
    } else {
      if (navDashBtn) navDashBtn.style.display = 'none';
    }
  }

  // Initialize or Restore Guest Session (Never overwrites logged-in user!)
  async function initGuestSession() {
    if (state.user && !state.user.isGuest) return state.user;
    if (state.user && state.user.isGuest) return state.user;
    try {
      const res = await fetch('/api/auth/guest', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        state.user = data.user;
        state.token = data.token;
        localStorage.setItem('kp_token', data.token);
        localStorage.setItem('kp_user', JSON.stringify(data.user));
        updateUserTag();
        return state.user;
      }
    } catch (e) {
      console.error('Guest init error', e);
    }
  }

  // Load Plans
  async function loadPlans() {
    try {
      const res = await fetch('/api/plans');
      const data = await res.json();
      if (!data.success) return;

      const container = document.getElementById('plansGrid');
      if (!container) return;
      container.innerHTML = '';

      data.plans.forEach((plan, index) => {
        const card = document.createElement('div');
        card.className = `plan-card ${index === 3 ? 'featured' : ''}`;
        card.innerHTML = `
          ${plan.badge ? `<span class="plan-badge">${plan.badge}</span>` : ''}
          <div class="plan-header">
            <h3 class="plan-title">${plan.name}</h3>
            <div class="plan-price-row">
              <span class="plan-price">₹${plan.price.toLocaleString('en-IN')}</span>
              <span class="plan-duration">/ ${plan.durationDays} Days</span>
            </div>
          </div>

          <div class="plan-meta-stats">
            <div class="stat-item">
              <span class="stat-label">Daily Signals</span>
              <span class="stat-val">${plan.dailyPredictions} Predictions/Day</span>
            </div>
            <div class="stat-item">
              <span class="stat-label">Validity</span>
              <span class="stat-val">${plan.durationDays} Active Days</span>
            </div>
          </div>

          <div class="plan-perf-notice">
            <strong>Platform Accuracy:</strong> ${plan.performance}
          </div>

          <ul class="plan-benefits">
            ${plan.benefits.map(b => `<li>${b}</li>`).join('')}
          </ul>

          <button type="button" class="btn-primary buy-plan-btn" data-plan-id="${plan.id}" data-plan-price="${plan.price}">
            <span>BUY NOW — ₹${plan.price}</span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </button>
        `;
        container.appendChild(card);
      });

      // Attach Buy Event Listeners
      document.querySelectorAll('.buy-plan-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
          const planId = btn.getAttribute('data-plan-id');
          const plan = data.plans.find(p => p.id === planId);
          if (plan) selectPlanAndOpenPayment(plan);
        });
      });
    } catch (err) {
      console.error('Error fetching plans:', err);
    }
  }

  // Helper: Reset Payment Proof Form (UTR & Screenshot)
  let selectedScreenshotFile = null;
  function resetPaymentProofForm() {
    selectedScreenshotFile = null;
    const utrInput = document.getElementById('paymentUtr');
    if (utrInput) utrInput.value = '';
    const utrCounter = document.getElementById('paymentUtrCount');
    if (utrCounter) {
      utrCounter.textContent = '0 / 12';
      utrCounter.style.color = 'var(--text-muted)';
    }
    const fileInput = document.getElementById('screenshotFile');
    if (fileInput) fileInput.value = '';
    const preview = document.getElementById('screenshotPreview');
    if (preview) {
      preview.src = '';
      preview.style.display = 'none';
    }
    const dzText = document.getElementById('dropzoneText');
    if (dzText) dzText.style.display = 'block';
    const changeHint = document.getElementById('screenshotChangeHint');
    if (changeHint) changeHint.style.display = 'none';
  }

  // Select Plan & Open Payment Flow
  async function selectPlanAndOpenPayment(plan) {
    state.selectedPlan = plan;
    if (!state.user) {
      await initGuestSession();
    }

    // Reset previous UTR & screenshot when switching plans
    resetPaymentProofForm();

    // Populate Payment View
    document.getElementById('checkoutPlanName').textContent = plan.name;
    document.getElementById('checkoutAmountDisplay').textContent = `₹${plan.price.toLocaleString('en-IN')}`;
    const qrCaption = document.getElementById('qrAmountCaption');
    if (qrCaption) qrCaption.textContent = `SCAN & PAY ₹${plan.price.toLocaleString('en-IN')}`;
    const userDisplay = (state.user && !state.user.isGuest) ? `USER: ${state.user.username.toUpperCase()}` : 'GUEST CHECKOUT';
    document.getElementById('checkoutUserTag').textContent = userDisplay;

    // Configure UPI App Deep Links immediately with exact tapped plan amount
    setupUpiAppLinks(plan.price, plan.name);

    // Fetch Dynamic QR Code from Server (with exact tapped plan amount embedded)
    await loadPaymentQr(plan.price, plan.name);

    switchView('payment');
  }

  // Load Payment QR and configure App Deep Links
  async function loadPaymentQr(amount, planName) {
    try {
      const note = planName ? `KrishanaPredi ${planName}` : `KrishanaPredi Rs ${amount}`;
      const res = await fetch(`/api/payment/qr?amount=${encodeURIComponent(amount)}&note=${encodeURIComponent(note)}`);
      const data = await res.json();
      if (data.success) {
        state.qrData = data;

        // Always use Dynamic Amount-Embedded QR Code
        const qrImg = document.getElementById('qrDisplayImg');
        if (qrImg && data.qrDataUrl) qrImg.src = data.qrDataUrl;

        const qrCaption = document.getElementById('qrAmountCaption');
        if (qrCaption) qrCaption.textContent = `SCAN & PAY ₹${Number(data.amount || amount).toLocaleString('en-IN')}`;

        // Configure Deep Links for Mobile Apps
        setupUpiAppLinks(data.amount || amount);
      }
    } catch (err) {
      console.error('QR fetch error:', err);
      showToast('Failed to load payment QR. Please try again.', 'error');
    }
  }

  // Helper: Build reliable UPI App Deep Links (PhonePe, GPay, Paytm, Universal UPI)
  function buildUpiUrls(amount, note) {
    const upiId = 'narwariya321@axl';
    const payeeName = 'Khushi Naravriya';
    const amtNum = Number(amount);
    const amt = (!isNaN(amtNum) && amtNum > 0) ? String(amtNum) : '1678';
    const cleanNote = String(note || `KrishanaPredi Rs ${amt}`).replace(/[^a-zA-Z0-9 ]/g, ' ').trim().slice(0, 40);

    // Clean NPCI UPI query (no merchant-only 'tr' param so personal UPI IDs are accepted by all apps)
    const query = `pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(payeeName)}&am=${encodeURIComponent(amt)}&cu=INR&tn=${encodeURIComponent(cleanNote)}`;
    const standardUpi = `upi://pay?${query}`;

    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isInAppWebView = /FBAN|FBAV|Instagram|Telegram|WhatsApp|wv\)|WebView/i.test(ua);

    let phonepeUri, gpayUri, paytmUri;

    if (isAndroid && !isInAppWebView) {
      // Android Chrome / Samsung / Firefox: standard Android Intent with package + universal upi:// fallback
      const fallback = encodeURIComponent(standardUpi);
      phonepeUri = `intent://pay?${query}#Intent;scheme=upi;package=com.phonepe.app;S.browser_fallback_url=${fallback};end`;
      gpayUri = `intent://pay?${query}#Intent;scheme=upi;package=com.google.android.apps.nbu.paisa.user;S.browser_fallback_url=${fallback};end`;
      paytmUri = `intent://pay?${query}#Intent;scheme=upi;package=net.one97.paytm;S.browser_fallback_url=${fallback};end`;
    } else if (isAndroid) {
      // Android In-App WebView (Instagram / Telegram / WhatsApp): direct schemes
      phonepeUri = `phonepe://pay?${query}`;
      gpayUri = `gpay://upi/pay?${query}`;
      paytmUri = `paytmmp://pay?${query}`;
    } else if (isIOS) {
      // iOS Safari / iPhone
      phonepeUri = `phonepe://pay?${query}`;
      gpayUri = `tez://upi/pay?${query}`;
      paytmUri = `paytmmp://pay?${query}`;
    } else {
      phonepeUri = standardUpi;
      gpayUri = standardUpi;
      paytmUri = standardUpi;
    }

    return { standardUpi, phonepeUri, gpayUri, paytmUri, upiId, amt };
  }

  // Helper: Attach UPI Link to Button using NATIVE <a> navigation (no preventDefault on mobile!)
  function attachAppOpener(elementId, appUri, standardUpi, upiId, appName) {
    const el = document.getElementById(elementId);
    if (!el) return;

    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isMobile = isAndroid || isIOS;
    const isInAppWebView = /FBAN|FBAV|Instagram|Telegram|WhatsApp|wv\)|WebView/i.test(ua);

    // Direct href preserves trusted user gesture so Android/iOS opens the installed APK natively
    el.href = isMobile ? appUri : '#';
    el.removeAttribute('target');

    el.onclick = (e) => {
      if (!isMobile) {
        // Desktop (Mac/Windows) cannot open mobile PhonePe/GPay/Paytm APKs
        e.preventDefault();
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(upiId).catch(() => {});
        }
        showToast(`UPI ID (${upiId}) copied! Please scan the QR code with your phone.`, 'success');
        return false;
      }

      // On Mobile: DO NOT call e.preventDefault() — let native browser navigation launch the APK!
      showToast(`Opening ${appName}...`, 'success');

      // In Android WebView only, if custom scheme didn't open the app within 1.4s, fall back to upi://pay
      if (isAndroid && isInAppWebView && appUri !== standardUpi) {
        const started = Date.now();
        setTimeout(() => {
          if (!document.hidden && (Date.now() - started) < 2500) {
            window.location.href = standardUpi;
          }
        }, 1400);
      }
      return true;
    };
  }

  // Setup Plan Purchase Deep Links
  function setupUpiAppLinks(amount, planName) {
    const note = planName ? `KrishanaPredi ${planName}` : `KrishanaPredi Rs ${amount}`;
    const urls = buildUpiUrls(amount, note);
    attachAppOpener('payPhonePeBtn', urls.phonepeUri, urls.standardUpi, urls.upiId, 'PhonePe');
    attachAppOpener('payGPayBtn', urls.gpayUri, urls.standardUpi, urls.upiId, 'Google Pay');
    attachAppOpener('payPaytmBtn', urls.paytmUri, urls.standardUpi, urls.upiId, 'Paytm');
    attachAppOpener('openUpiAppBtn', urls.standardUpi, urls.standardUpi, urls.upiId, 'UPI App');
  }

  // Setup Wallet Deposit Deep Links & Dynamic QR
  async function setupWalletUpiAppLinks(amount) {
    const amt = amount || 300;
    const urls = buildUpiUrls(amt, 'Wallet_Deposit');

    attachAppOpener('walletPayPhonePeBtn', urls.phonepeUri, urls.standardUpi, urls.upiId, 'PhonePe');
    attachAppOpener('walletPayGPayBtn', urls.gpayUri, urls.standardUpi, urls.upiId, 'Google Pay');
    attachAppOpener('walletPayPaytmBtn', urls.paytmUri, urls.standardUpi, urls.upiId, 'Paytm');
    attachAppOpener('walletOpenUpiAppBtn', urls.standardUpi, urls.standardUpi, urls.upiId, 'UPI App');

    // Also fetch dynamic QR code for this wallet amount
    try {
      const res = await fetch(`/api/payment/qr?amount=${encodeURIComponent(amt)}&note=${encodeURIComponent('KrishanaPredi Wallet Deposit')}`);
      const data = await res.json();
      if (data.success) {
        const qrImg = document.getElementById('walletQrImg');
        if (qrImg && data.qrDataUrl) qrImg.src = data.qrDataUrl;
        const qrAmt = document.getElementById('walletQrAmtDisplay');
        if (qrAmt) qrAmt.textContent = `₹${Number(amt).toLocaleString('en-IN')}`;
      }
    } catch(err) {
      console.warn('Wallet QR fetch error', err);
    }
  }

  // Check Pending Payment Status
  async function checkPendingStatus() {
    if (!state.pendingRequestId) return;

    try {
      const res = await fetch(`/api/payment/status/${state.pendingRequestId}`);
      if (res.status === 404) {
        // Request no longer exists on server -> clear stale pending state
        clearInterval(state.pollingInterval);
        state.pendingRequestId = null;
        localStorage.removeItem('kp_pending_req');
        switchView('plans');
        return;
      }
      const data = await res.json();
      if (!data.success) return;

      // Keep status card details synced (important after page refresh)
      const reqIdEl = document.getElementById('statusReqId');
      const planNameEl = document.getElementById('statusPlanName');
      const amtEl = document.getElementById('statusAmount');
      if (reqIdEl && data.id) reqIdEl.textContent = data.id;
      if (planNameEl && data.planName) planNameEl.textContent = data.planName;
      if (amtEl && data.amount) amtEl.textContent = `₹${Number(data.amount).toLocaleString('en-IN')}`;

      if (data.status === 'APPROVED' && data.generatedKey) {
        // Owner Approved!
        state.approvedKey = data.generatedKey;
        localStorage.setItem('kp_approved_key', data.generatedKey);
        localStorage.removeItem('kp_pending_req');
        clearInterval(state.pollingInterval);

        // Show Approved UI
        document.getElementById('statusPendingState').style.display = 'none';
        const rejState = document.getElementById('statusRejectedState');
        if (rejState) rejState.style.display = 'none';
        document.getElementById('statusApprovedState').style.display = 'block';
        document.getElementById('displayApprovedKey').textContent = data.generatedKey;

        showToast('Payment Verified by Admin! Key Generated.', 'success');
      } else if (data.status === 'REJECTED') {
        clearInterval(state.pollingInterval);
        localStorage.removeItem('kp_pending_req');
        const reason = data.rejectReason || 'Invalid screenshot or UTR reference';
        document.getElementById('statusPendingState').style.display = 'none';
        document.getElementById('statusApprovedState').style.display = 'none';
        const rejState = document.getElementById('statusRejectedState');
        const rejReasonEl = document.getElementById('statusRejectReason');
        if (rejReasonEl) rejReasonEl.textContent = reason;
        if (rejState) rejState.style.display = 'block';
        showToast('Payment verification rejected: ' + reason, 'error');
      }
    } catch (err) {
      console.error('Status check error:', err);
    }
  }

  function startStatusPolling(requestId) {
    state.pendingRequestId = requestId;
    localStorage.setItem('kp_pending_req', requestId);

    if (state.pollingInterval) clearInterval(state.pollingInterval);

    // Initial check and then interval
    checkPendingStatus();
    state.pollingInterval = setInterval(checkPendingStatus, 4000);
  }

  // Populate Dashboard UI
  function populateDashboard() {
    if (!state.activatedPlan) return;

    const p = state.activatedPlan;
    document.getElementById('dashPlanName').textContent = p.planName;
    document.getElementById('dashRemainingDays').textContent = `${p.durationDays} Days`;
    document.getElementById('dashActiveKeyText').textContent = p.key;

    if (state.gameLinkData) {
      const g = state.gameLinkData.game;
      document.getElementById('dashSelectedGame').textContent = (g === 'Prime Games' || g === 'PRIME GAMES') ? '👑 PRIME GAMES' : g;
      document.getElementById('dashGameLinkPreview').textContent = state.gameLinkData.gameLink;
    }

    loadPredictionHistory(p.key);
  }

  // Load History
  async function loadPredictionHistory(key) {
    try {
      const res = await fetch(`/api/predictions/history?key=${encodeURIComponent(key)}`);
      const data = await res.json();
      if (!data.success) return;

      const container = document.getElementById('predictionHistoryList');
      if (!container) return;

      if (data.history.length === 0) {
        container.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 0.8rem; padding: 12px;">No signals generated yet.</div>';
        return;
      }

      container.innerHTML = data.history.map(item => {
        const time = new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const val = item.data.targetMultiplier || item.data.predictedColor || item.data.favoredSide || (item.data.recommendedSpots ? item.data.recommendedSpots.join(', ') : 'SIGNAL');
        return `
          <div class="history-item">
            <div>
              <div style="font-weight: 700; color: #fff; font-size: 0.85rem;">${item.game} — <span style="color: var(--neon-green);">${val}</span></div>
              <div style="font-size: 0.72rem; color: var(--text-muted);">Seed: ${item.seedHash} • ${time}</div>
            </div>
            <div style="font-size: 0.75rem; color: var(--neon-accent); font-weight: 700;">
              ${item.data.estimatedConfidence || 'Verified'}
            </div>
          </div>
        `;
      }).join('');
    } catch (e) {
      console.error('History load error:', e);
    }
  }

  // Wallet Balance & Transaction History (Available vs Pending Display)
  async function loadWallet() {
    if (!state.user) await initGuestSession();
    try {
      const res = await fetch(`/api/wallet?userId=${state.user?.id}`);
      const data = await res.json();
      if (data.success) {
        const availBal = data.availableBalance !== undefined ? data.availableBalance : (data.balance || 0);
        const pendAmt = data.pendingAmount || 0;

        const availDisplay = document.getElementById('walletBalanceDisplay');
        if (availDisplay) {
          availDisplay.textContent = `₹${availBal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }

        const pendDisplay = document.getElementById('walletPendingDisplay');
        if (pendDisplay) {
          pendDisplay.textContent = `₹${pendAmt.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }

        const headerWalletAmt = document.getElementById('headerWalletAmt');
        if (headerWalletAmt) {
          headerWalletAmt.textContent = `₹${availBal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
        }

        const txList = document.getElementById('walletTxList');
        if (txList) {
          if (!data.transactions || data.transactions.length === 0) {
            txList.innerHTML = '<div style="text-align: center; color: var(--text-muted); font-size: 0.8rem; padding: 18px;">No transactions recorded yet.</div>';
          } else {
            txList.innerHTML = data.transactions.map(t => {
              const isDeposit = t.type === 'DEPOSIT';
              const isPending = t.status === 'PENDING';
              const isApproved = t.status === 'APPROVED' || t.status === 'COMPLETED';
              const isRejected = t.status === 'REJECTED';

              let badgeHtml = '';
              if (isPending) {
                badgeHtml = '<span class="tx-badge pending">⏳ Pending Approval</span>';
              } else if (isApproved) {
                badgeHtml = '<span class="tx-badge approved">✔ Approved</span>';
              } else if (isRejected) {
                badgeHtml = '<span class="tx-badge rejected">✖ Rejected</span>';
              } else {
                badgeHtml = `<span class="tx-badge">${escapeHtml(t.status || 'COMPLETED')}</span>`;
              }

              const sign = isDeposit ? '+' : '-';
              const amtColor = isDeposit ? (isPending ? 'var(--neon-yellow)' : 'var(--neon-green)') : 'var(--neon-accent)';

              return `
                <div class="history-item">
                  <div style="flex: 1; min-width: 0;">
                    <div style="font-weight: 700; color: #fff; font-size: 0.85rem; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
                      <span>${isDeposit ? 'Deposit Request' : (t.type === 'WITHDRAWAL' ? 'Withdrawal' : t.type)}</span>
                      ${badgeHtml}
                    </div>
                    <div style="font-size: 0.72rem; color: var(--text-muted); margin-top: 3px;">
                      ${new Date(t.createdAt).toLocaleString()} ${t.utr ? '• Ref / UTR: ' + t.utr : ''}
                    </div>
                    ${t.rejectionReason ? `<div style="font-size: 0.7rem; color: #ff6b81; margin-top: 2px;">Reason: ${escapeHtml(t.rejectionReason)}</div>` : ''}
                  </div>
                  <div style="text-align: right; margin-left: 8px;">
                    <div style="font-size: 0.95rem; font-weight: 800; color: ${amtColor}; font-family: monospace;">
                      ${sign}₹${Number(t.amount).toLocaleString('en-IN')}
                    </div>
                    ${isDeposit && isPending ? '<span style="font-size: 0.65rem; color: var(--neon-yellow); display: block;">Pending Admin</span>' : ''}
                  </div>
                </div>
              `;
            }).join('');
          }
        }
      }
    } catch (e) {
      console.error('Wallet error:', e);
    }
  }

  // -------------------------------------------------------------
  // EVENT LISTENERS INITIALIZATION
  // -------------------------------------------------------------
  function setupEventListeners() {

    // Brand Click -> Plans
    document.getElementById('brandHomeBtn')?.addEventListener('click', () => {
      if (state.activatedPlan && state.gameLinkData) {
        switchView('dashboard');
      } else {
        switchView('plans');
      }
    });

    // Auth Tabs
    const tabLoginBtn = document.getElementById('tabLoginBtn');
    const tabRegisterBtn = document.getElementById('tabRegisterBtn');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    tabLoginBtn?.addEventListener('click', () => {
      tabLoginBtn.classList.add('active');
      tabRegisterBtn.classList.remove('active');
      loginForm.style.display = 'block';
      registerForm.style.display = 'none';
    });

    tabRegisterBtn?.addEventListener('click', () => {
      tabRegisterBtn.classList.add('active');
      tabLoginBtn.classList.remove('active');
      loginForm.style.display = 'none';
      registerForm.style.display = 'block';
    });

    // Login Form Submit (Instant AJAX without page reload)
    loginForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const usernameInput = document.getElementById('loginUsername');
      const passwordInput = document.getElementById('loginPassword');
      const username = usernameInput.value.trim();
      const password = passwordInput.value;

      if (!username || !password) {
        showToast('Please enter username and password', 'error');
        return;
      }

      const submitBtn = loginForm.querySelector('button[type="submit"]');
      const originalText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>LOGGING IN...</span>`;

      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        const data = await res.json();

        if (data.success && data.token) {
          state.user = {
            id: data.user.id,
            username: data.user.username,
            isGuest: false
          };
          state.token = data.token;
          localStorage.setItem('kp_token', data.token);
          localStorage.setItem('kp_user', JSON.stringify(state.user));
          updateUserTag();
          updateNavVisibility();
          showToast(`Welcome back, ${state.user.username}! Choose your prediction plan below.`, 'success');

          // Transition directly to Buy Key / Plans page
          switchView('plans');
        } else {
          showToast(data.message || 'Login failed', 'error');
        }
      } catch (err) {
        console.error('Login error:', err);
        showToast('Network error during login', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      }
    });

    // Register Form Submit (Instant AJAX without page reload)
    registerForm?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('regUsername').value.trim();
      const email = document.getElementById('regEmail').value.trim();
      const password = document.getElementById('regPassword').value;

      if (!username || !password) {
        showToast('Please choose a username and password', 'error');
        return;
      }

      const submitBtn = registerForm.querySelector('button[type="submit"]');
      const originalText = submitBtn.innerHTML;
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>CREATING ACCOUNT...</span>`;

      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, email, password })
        });
        const data = await res.json();

        if (data.success && data.token) {
          state.user = {
            id: data.user.id,
            username: data.user.username,
            isGuest: false
          };
          state.token = data.token;
          localStorage.setItem('kp_token', data.token);
          localStorage.setItem('kp_user', JSON.stringify(state.user));
          updateUserTag();
          updateNavVisibility();
          showToast(data.message || 'Account created successfully!', 'success');
          switchView('plans');
        } else {
          showToast(data.message || 'Registration failed', 'error');
        }
      } catch (err) {
        console.error('Register error:', err);
        showToast('Network error during registration', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = originalText;
      }
    });

    // Logout Button Handler (supports external or fallback logout triggers)
    document.getElementById('logoutBtn')?.addEventListener('click', handleLogout);

    // Continue as Guest: DIRECTLY allows user to purchase a plan
    document.getElementById('guestBtn')?.addEventListener('click', async () => {
      if (!state.user || state.user.isGuest) {
        await initGuestSession();
      }
      showToast('Continuing as Guest session.', 'success');
      switchView('plans');
    });

    // Quick Paste Key Banners
    document.getElementById('quickPasteBanner')?.addEventListener('click', () => switchView('pasteKey'));
    document.getElementById('haveKeyBanner')?.addEventListener('click', () => switchView('pasteKey'));

    // Navigation Tabs
    navBtns.plans?.addEventListener('click', () => switchView('plans'));
    navBtns.key?.addEventListener('click', () => switchView('pasteKey'));
    navBtns.game?.addEventListener('click', () => {
      if (!state.activatedPlan) {
        showToast('Please activate your key first!', 'error');
        switchView('pasteKey');
      } else {
        switchView('gameLink');
      }
    });
    navBtns.dash?.addEventListener('click', () => {
      if (!state.activatedPlan || !state.gameLinkData) {
        showToast('Active key and game link required!', 'error');
      } else {
        switchView('dashboard');
      }
    });
    navBtns.wallet?.addEventListener('click', () => {
      loadWallet();
      switchView('wallet');
    });

    // Back to Plans from Payment
    document.getElementById('backToPlansBtn')?.addEventListener('click', () => switchView('plans'));

    // Copy Wallet UPI ID
    document.getElementById('copyWalletUpiBtn')?.addEventListener('click', () => {
      const upiText = 'narwariya321@axl';
      navigator.clipboard.writeText(upiText).then(() => {
        showToast('UPI ID copied: ' + upiText, 'success');
      }).catch(() => showToast('Copied: ' + upiText));
    });

    // Wallet Tabs Switcher: Global + Event listeners
    window.switchWalletTab = function(tabName) {
      const tabDepositBtn = document.getElementById('tabDepositBtn');
      const tabWithdrawBtn = document.getElementById('tabWithdrawBtn');
      const walletDepositSection = document.getElementById('walletDepositSection');
      const walletWithdrawSection = document.getElementById('walletWithdrawSection');

      if (tabName === 'deposit') {
        tabDepositBtn?.classList.add('active');
        tabWithdrawBtn?.classList.remove('active');
        if (walletDepositSection) walletDepositSection.style.display = 'block';
        if (walletWithdrawSection) walletWithdrawSection.style.display = 'none';
      } else {
        tabWithdrawBtn?.classList.add('active');
        tabDepositBtn?.classList.remove('active');
        if (walletWithdrawSection) walletWithdrawSection.style.display = 'block';
        if (walletDepositSection) walletDepositSection.style.display = 'none';
        loadWallet();
      }
    };

    document.getElementById('tabDepositBtn')?.addEventListener('click', (e) => {
      e.preventDefault();
      window.switchWalletTab('deposit');
    });
    document.getElementById('tabWithdrawBtn')?.addEventListener('click', (e) => {
      e.preventDefault();
      window.switchWalletTab('withdraw');
    });

    // Amount Quick Selection: Global + Event listeners
    window.selectDepositAmount = function(amt) {
      const numAmt = Number(amt) || 300;
      
      // Update .amount-select-card active class
      document.querySelectorAll('.amount-select-card').forEach(card => {
        if (Number(card.getAttribute('data-amt')) === numAmt) {
          card.classList.add('active');
        } else {
          card.classList.remove('active');
        }
      });

      // Update input
      const input = document.getElementById('depositAmount');
      if (input) {
        input.value = numAmt;
      }

      // Update live daily return text
      const dailyReturnEl = document.getElementById('dailyReturnAmount');
      if (dailyReturnEl) {
        const returnVal = (numAmt * 0.02).toFixed(2);
        dailyReturnEl.textContent = `+₹${returnVal} / day`;
      }

      // Update UPI app badges
      ['phonepeAmtTag', 'gpayAmtTag', 'paytmAmtTag', 'upiAmtTag'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = `₹${numAmt}`;
      });

      // Update submit button text
      const btnText = document.getElementById('depositBtnText');
      if (btnText) {
        btnText.textContent = `CONFIRM DEPOSIT OF ₹${numAmt.toLocaleString('en-IN')} (+2% DAILY)`;
      }

      setupWalletUpiAppLinks(numAmt);
    };

    // Attach click and touchend on amount cards
    document.querySelectorAll('.amount-select-card').forEach(card => {
      ['click', 'touchend'].forEach(evtName => {
        card.addEventListener(evtName, (e) => {
          e.preventDefault();
          const amt = Number(card.getAttribute('data-amt')) || 300;
          window.selectDepositAmount(amt);
        });
      });
    });

    // Dynamic input change updates UPI deep links & live returns
    document.getElementById('depositAmount')?.addEventListener('input', (e) => {
      const amt = Number(e.target.value);
      if (amt >= 300) {
        document.querySelectorAll('.amount-select-card').forEach(card => {
          if (Number(card.getAttribute('data-amt')) === amt) {
            card.classList.add('active');
          } else {
            card.classList.remove('active');
          }
        });

        const dailyReturnEl = document.getElementById('dailyReturnAmount');
        if (dailyReturnEl) {
          const returnVal = (amt * 0.02).toFixed(2);
          dailyReturnEl.textContent = `+₹${returnVal} / day`;
        }

        ['phonepeAmtTag', 'gpayAmtTag', 'paytmAmtTag', 'upiAmtTag'].forEach(id => {
          const el = document.getElementById(id);
          if (el) el.textContent = `₹${amt}`;
        });

        const btnText = document.getElementById('depositBtnText');
        if (btnText) {
          btnText.textContent = `CONFIRM DEPOSIT OF ₹${amt.toLocaleString('en-IN')} (+2% DAILY)`;
        }

        setupWalletUpiAppLinks(amt);
      }
    });

    // Strict Numeric Enforcement on UTR Inputs (0-9 only, max 12 digits + live counter)
    function enforceNumericOnly(inputId, counterId) {
      const el = document.getElementById(inputId);
      if (!el) return;
      const counterEl = counterId ? document.getElementById(counterId) : null;

      const sanitize = () => {
        el.value = el.value.replace(/\D/g, '').slice(0, 12);
        if (counterEl) {
          const len = el.value.length;
          counterEl.textContent = `${len} / 12`;
          counterEl.style.color = len === 12 ? 'var(--neon-green)' : 'var(--text-muted)';
        }
      };

      el.addEventListener('input', sanitize);
      el.addEventListener('paste', () => setTimeout(sanitize, 0));
    }

    enforceNumericOnly('paymentUtr', 'paymentUtrCount');
    enforceNumericOnly('depositUtr');

    // Wallet Deposit Form Submission
    document.getElementById('walletDepositForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = document.getElementById('depositAmount').value;
      const utr = (document.getElementById('depositUtr').value || '').trim();

      const numAmount = Number(amount);
      if (!amount || isNaN(numAmount) || numAmount < 300) {
        showToast('Minimum deposit amount is ₹300.', 'error');
        return;
      }

      if (!/^\d{12}$/.test(utr)) {
        showToast('Invalid UTR! Please enter exact 12-digit numeric reference number.', 'error');
        return;
      }

      const btn = document.getElementById('depositSubmitBtn');
      btn.disabled = true;
      btn.innerHTML = `<span>PROCESSING DEPOSIT...</span>`;

      try {
        const res = await fetch('/api/wallet/deposit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: state.user?.id || 'GUEST_' + Date.now(),
            amount,
            utr
          })
        });
        const data = await res.json();

        if (data.success) {
          showToast('Payment submitted. Wallet balance will be updated after admin approval.', 'success');

          // Display the Deposit Status Alert box with full details
          const alertBox = document.getElementById('depositStatusAlert');
          const alertDetails = document.getElementById('depositAlertDetails');
          if (alertBox && alertDetails) {
            const dep = data.deposit || {};
            alertDetails.innerHTML = `
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>Requested Amount:</span>
                <strong style="color: var(--neon-green); font-size: 0.85rem;">₹${Number(dep.amount || numAmount).toLocaleString('en-IN')}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>UTR / Reference:</span>
                <strong style="letter-spacing: 1px; color: #fff;">${escapeHtml(dep.utr || utr)}</strong>
              </div>
              <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
                <span>Date & Time:</span>
                <span>${new Date(dep.createdAt || Date.now()).toLocaleString()}</span>
              </div>
              <div style="display: flex; justify-content: space-between;">
                <span>Current Status:</span>
                <span style="color: #facc15; font-weight: 800;">PENDING ADMIN APPROVAL</span>
              </div>
            `;
            alertBox.style.display = 'block';
            alertBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }

          document.getElementById('depositAmount').value = '';
          document.getElementById('depositUtr').value = '';
          loadWallet();
        } else {
          showToast(data.message || 'Deposit failed', 'error');
        }
      } catch (err) {
        showToast('Network error during deposit', 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = `
          <span>CONFIRM DEPOSIT (+2% DAILY)</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        `;
      }
    });

    // Copy UPI ID
    document.getElementById('copyUpiBtn')?.addEventListener('click', () => {
      const upiText = document.getElementById('upiIdText')?.textContent || 'narwariya321@axl';
      navigator.clipboard.writeText(upiText).then(() => {
        showToast('UPI ID copied to clipboard: ' + upiText, 'success');
      }).catch(() => {
        showToast('Copied: ' + upiText);
      });
    });

    // Dropzone for Payment Screenshot (Click + Drag & Drop, no click-bubble recursion)
    const dropzoneBox = document.getElementById('dropzoneBox');
    const screenshotFileInput = document.getElementById('screenshotFile');
    const screenshotPreview = document.getElementById('screenshotPreview');
    const dropzoneText = document.getElementById('dropzoneText');
    const screenshotChangeHint = document.getElementById('screenshotChangeHint');

    function handleSelectedScreenshot(file) {
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('Screenshot is too large! Max size is 10MB.', 'error');
        return;
      }
      selectedScreenshotFile = file;
      const reader = new FileReader();
      reader.onload = (re) => {
        if (screenshotPreview) {
          screenshotPreview.src = re.target.result;
          screenshotPreview.style.display = 'block';
        }
        if (dropzoneText) dropzoneText.style.display = 'none';
        if (screenshotChangeHint) screenshotChangeHint.style.display = 'block';
      };
      reader.readAsDataURL(file);
    }

    // Prevent click bubbling from hidden <input> back to #dropzoneBox (fixes Safari/Chrome stack overflow glitch)
    screenshotFileInput?.addEventListener('click', (e) => {
      e.stopPropagation();
    });

    dropzoneBox?.addEventListener('click', (e) => {
      if (e.target !== screenshotFileInput) {
        screenshotFileInput?.click();
      }
    });

    dropzoneBox?.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzoneBox.classList.add('drag-over');
    });

    dropzoneBox?.addEventListener('dragleave', () => {
      dropzoneBox.classList.remove('drag-over');
    });

    dropzoneBox?.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzoneBox.classList.remove('drag-over');
      const droppedFile = e.dataTransfer?.files?.[0];
      if (droppedFile) {
        handleSelectedScreenshot(droppedFile);
      }
    });

    screenshotFileInput?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) {
        handleSelectedScreenshot(file);
      }
    });

    // Retry Payment Button (from Rejected Status view)
    document.getElementById('retryPaymentBtn')?.addEventListener('click', () => {
      resetPaymentProofForm();
      if (state.selectedPlan) {
        switchView('payment');
      } else {
        switchView('plans');
      }
    });

    // Submit Payment Form
    document.getElementById('paymentSubmitForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();

      const utrInput = document.getElementById('paymentUtr');
      const utr = (utrInput?.value || '').replace(/\D/g, '').trim();
      if (utrInput) utrInput.value = utr;

      if (!/^\d{12}$/.test(utr)) {
        showToast('Invalid UTR! Please enter exact 12-digit numeric UTR number.', 'error');
        utrInput?.focus();
        return;
      }

      const file = selectedScreenshotFile || screenshotFileInput?.files?.[0];
      if (!file) {
        showToast('Please upload your payment screenshot first.', 'error');
        return;
      }

      const submitBtn = document.getElementById('submitPaymentBtn');
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>SUBMITTING...</span>`;

      try {
        const formData = new FormData();
        formData.append('screenshot', file);
        formData.append('planId', state.selectedPlan ? state.selectedPlan.id : 'plan_1678');
        formData.append('amount', state.selectedPlan ? state.selectedPlan.price : 1678);
        formData.append('utr', utr);
        formData.append('userId', state.user?.id || 'GUEST_' + Date.now());

        const res = await fetch('/api/payment/submit', {
          method: 'POST',
          body: formData
        });

        let data;
        try {
          data = await res.json();
        } catch (parseErr) {
          throw new Error('Server returned an unexpected response. Please retry.');
        }

        if (res.ok && data.success) {
          showToast('Payment submitted for verification!', 'success');
          const paidPrice = state.selectedPlan ? state.selectedPlan.price : 1678;

          // Update Status View Elements
          document.getElementById('statusReqId').textContent = data.requestId;
          document.getElementById('statusPlanName').textContent = state.selectedPlan ? state.selectedPlan.name : 'Starter';
          document.getElementById('statusAmount').textContent = `₹${Number(paidPrice).toLocaleString('en-IN')}`;

          document.getElementById('statusPendingState').style.display = 'block';
          document.getElementById('statusApprovedState').style.display = 'none';
          const rejState = document.getElementById('statusRejectedState');
          if (rejState) rejState.style.display = 'none';

          resetPaymentProofForm();
          startStatusPolling(data.requestId);
          switchView('status');
        } else {
          showToast(data.message || 'Submission failed. Please check UTR and screenshot.', 'error');
        }
      } catch (err) {
        console.error('Payment submit error:', err);
        showToast(err.message || 'Network error submitting payment', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
          <span>SUBMIT FOR VERIFICATION</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        `;
      }
    });

    // Copy Approved Key Button
    document.getElementById('copyApprovedKeyBtn')?.addEventListener('click', () => {
      const key = document.getElementById('displayApprovedKey')?.textContent || state.approvedKey;
      if (key) {
        navigator.clipboard.writeText(key).then(() => {
          showToast('Key copied: ' + key, 'success');
        });
      }
    });

    // Proceed to Activate Key Button
    document.getElementById('proceedToActivateKeyBtn')?.addEventListener('click', () => {
      const key = document.getElementById('displayApprovedKey')?.textContent || state.approvedKey;
      if (key) {
        document.getElementById('inputLicenseKey').value = key;
      }
      switchView('pasteKey');
    });

    // Paste from Clipboard helper (extracts 9-digit numeric key cleanly)
    document.getElementById('pasteFromClipboardBtn')?.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          const digits = text.replace(/\D/g, '').slice(0, 9);
          document.getElementById('inputLicenseKey').value = digits || text.trim();
          showToast('Pasted from clipboard', 'success');
        }
      } catch (err) {
        showToast('Please paste manually using Ctrl+V / Cmd+V', 'error');
      }
    });

    // Key Activation Form (Server-Side 9-Digit Key Validation)
    const licenseKeyInput = document.getElementById('inputLicenseKey');
    licenseKeyInput?.addEventListener('input', function() {
      this.value = this.value.replace(/\D/g, '').slice(0, 9);
    });

    document.getElementById('keyActivationForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const key = (document.getElementById('inputLicenseKey').value || '').replace(/\D/g, '').trim();
      if (!/^\d{9}$/.test(key)) {
        showToast('Invalid Key! Please enter your exact 9-digit numeric license key.', 'error');
        return;
      }

      const submitBtn = document.getElementById('activateKeySubmitBtn');
      submitBtn.disabled = true;
      submitBtn.innerHTML = `<span>VALIDATING KEY...</span>`;

      try {
        const res = await fetch('/api/keys/activate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, userId: state.user?.id })
        });
        const data = await res.json();

        if (data.success) {
          state.activatedPlan = data.plan;
          localStorage.setItem('kp_activated_plan', JSON.stringify(data.plan));
          showToast('Plan Activated Successfully! Now select your game.', 'success');

          // Reveal Game Link tab and switch to it!
          updateNavVisibility();
          switchView('gameLink');
        } else {
          showToast(data.message || 'Key activation failed', 'error');
        }
      } catch (err) {
        console.error('Key activation error:', err);
        showToast('Server communication error', 'error');
      } finally {
        submitBtn.disabled = false;
        submitBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
          <span>ACTIVATE KEY</span>
        `;
      }
    });

    // Custom Cyber Glassmorphism Dropdown Initialization & Game Preview
    const selectGame = document.getElementById('selectGame');
    const inputGameLink = document.getElementById('inputGameLink');
    const previewCard = document.getElementById('gameLinkPreviewCard');
    const previewGameTitle = document.getElementById('previewGameTitle');
    const previewGameUrl = document.getElementById('previewGameUrl');
    const previewGameIcon = document.getElementById('previewGameIcon');

    const customDropdown = document.getElementById('customGameDropdown');
    const dropdownTrigger = document.getElementById('selectGameTrigger');
    const dropdownItems = document.querySelectorAll('.custom-dropdown-item');
    const triggerTitle = document.getElementById('triggerGameTitle');
    const triggerSub = document.getElementById('triggerGameSubtitle');
    const triggerIcon = document.getElementById('triggerGameIcon');

    // Toggle dropdown open / close
    dropdownTrigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = customDropdown.classList.contains('open');
      if (isOpen) {
        customDropdown.classList.remove('open');
        dropdownTrigger.setAttribute('aria-expanded', 'false');
      } else {
        customDropdown.classList.add('open');
        dropdownTrigger.setAttribute('aria-expanded', 'true');
      }
    });

    // Close dropdown on outside click
    document.addEventListener('click', (e) => {
      if (customDropdown && !customDropdown.contains(e.target)) {
        customDropdown.classList.remove('open');
        dropdownTrigger?.setAttribute('aria-expanded', 'false');
      }
    });

    // Close on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && customDropdown?.classList.contains('open')) {
        customDropdown.classList.remove('open');
        dropdownTrigger?.setAttribute('aria-expanded', 'false');
      }
    });

    // Handle Item Selection with Green Highlight & Checkmark
    dropdownItems.forEach(item => {
      item.addEventListener('click', () => {
        const val = item.getAttribute('data-value');
        const title = item.getAttribute('data-title') || val;
        const sub = item.getAttribute('data-sub') || '';
        const iconHtml = item.querySelector('.game-item-icon')?.innerHTML || '';

        dropdownItems.forEach(i => {
          i.classList.remove('active');
          i.setAttribute('aria-selected', 'false');
        });
        item.classList.add('active');
        item.setAttribute('aria-selected', 'true');

        if (selectGame) {
          selectGame.value = val;
          selectGame.dispatchEvent(new Event('change'));
        }

        if (triggerTitle) triggerTitle.textContent = title;
        if (triggerSub) triggerSub.textContent = sub;
        if (triggerIcon && iconHtml) triggerIcon.innerHTML = iconHtml;
        if (previewGameIcon && iconHtml) previewGameIcon.innerHTML = iconHtml;

        customDropdown.classList.remove('open');
        dropdownTrigger.setAttribute('aria-expanded', 'false');
        updateGamePreview();
      });
    });

    function updateGamePreview() {
      const url = inputGameLink.value.trim();
      const activeItem = document.querySelector('.custom-dropdown-item.active');
      const displayTitle = activeItem ? (activeItem.getAttribute('data-title') || activeItem.getAttribute('data-value')) : selectGame.value;

      if (url) {
        previewCard.style.display = 'flex';
        previewGameTitle.textContent = displayTitle;
        previewGameUrl.textContent = url;
      } else {
        previewCard.style.display = 'none';
      }
    }

    selectGame?.addEventListener('change', updateGamePreview);
    inputGameLink?.addEventListener('input', updateGamePreview);

    // Game Link Form Submission
    document.getElementById('gameLinkSubmitForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!state.activatedPlan) {
        showToast('Please activate key first', 'error');
        switchView('pasteKey');
        return;
      }

      const game = selectGame.value;
      const gameLink = inputGameLink.value.trim();

      try {
        const res = await fetch('/api/game-link', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key: state.activatedPlan.key,
            game,
            gameLink,
            userId: state.user?.id
          })
        });
        const data = await res.json();

        if (data.success) {
          state.gameLinkData = data.gameLink;
          localStorage.setItem('kp_game_link', JSON.stringify(data.gameLink));
          showToast('Game Synchronized! Prediction Engine Unlocked.', 'success');

          updateNavVisibility();
          switchView('dashboard');
        } else {
          showToast(data.message || 'Error saving game link', 'error');
        }
      } catch (err) {
        console.error('Game link error:', err);
        showToast('Network error saving game link', 'error');
      }
    });

    // Prediction Generator Button
    document.getElementById('generatePredBtn')?.addEventListener('click', async () => {
      if (!state.activatedPlan) return;

      const btn = document.getElementById('generatePredBtn');
      const metric = document.getElementById('predMainMetric');
      const label = document.getElementById('predTypeLabel');

      btn.disabled = true;
      metric.textContent = 'SCANNING...';
      label.textContent = 'Analyzing entropy seed and flight velocity...';

      try {
        const res = await fetch('/api/predictions/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            key: state.activatedPlan.key,
            game: state.gameLinkData?.game || 'Aviator'
          })
        });
        const data = await res.json();

        if (data.success) {
          const p = data.prediction;
          const details = document.getElementById('predMatrixDetails');
          const notice = document.getElementById('predRecommendationNotice');

          details.style.display = 'grid';
          notice.style.display = 'block';

          if (p.data.targetMultiplier) {
            metric.textContent = p.data.targetMultiplier;
            label.textContent = 'Estimated Optimal Multiplier';
            document.getElementById('predSafeTarget').textContent = p.data.safeCashout || '--';
          } else if (p.data.predictedColor) {
            metric.textContent = p.data.predictedColor;
            label.textContent = 'High Density Color Bias';
            document.getElementById('predSafeTarget').textContent = `Odds: ${p.data.numberOdds?.join(', ')}`;
          } else if (p.data.favoredSide) {
            metric.textContent = p.data.favoredSide;
            label.textContent = 'Card Probability Advantage';
            document.getElementById('predSafeTarget').textContent = p.data.patternTrend;
          } else if (p.data.recommendedSpots) {
            metric.textContent = p.data.recommendedSpots.join(' • ');
            label.textContent = 'Safe Tile Heatmap Coordinate';
            document.getElementById('predSafeTarget').textContent = p.data.riskTier;
          }

          document.getElementById('predConfidence').textContent = p.data.estimatedConfidence;
          notice.textContent = p.data.recommendation;

          document.getElementById('radarSeedHash').textContent = `SEED: ${p.seedHash}`;
          document.getElementById('dashPredictionQuota').textContent = `${p.countToday} / ${p.dailyLimit} Signals`;

          showToast('New Prediction Signal Generated!', 'success');
          loadPredictionHistory(state.activatedPlan.key);
        } else {
          metric.textContent = 'LIMIT';
          label.textContent = data.message;
          showToast(data.message, 'error');
        }
      } catch (err) {
        console.error('Prediction error:', err);
        showToast('Error connecting to prediction matrix', 'error');
      } finally {
        btn.disabled = false;
      }
    });

    // Dashboard Copy Key Button
    document.getElementById('dashCopyKeyBtn')?.addEventListener('click', () => {
      const key = state.activatedPlan?.key;
      if (key) {
        navigator.clipboard.writeText(key).then(() => {
          showToast('License Key copied to clipboard', 'success');
        });
      }
    });

    // Wallet Withdraw Form
    document.getElementById('walletWithdrawForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const amount = document.getElementById('withdrawAmount').value;
      const upiId = document.getElementById('withdrawUpi').value;

      if (!amount || !upiId) {
        showToast('Please enter both amount and UPI ID', 'error');
        return;
      }

      try {
        const res = await fetch('/api/wallet/withdraw', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: state.user?.id, amount, upiId })
        });
        const data = await res.json();
        if (data.success) {
          showToast('Withdrawal submitted for review', 'success');
          loadWallet();
        } else {
          showToast(data.message || 'Withdrawal failed', 'error');
        }
      } catch (e) {
        showToast('Withdrawal network error', 'error');
      }
    });
  }

  // -------------------------------------------------------------
  // BOOTSTRAP APP
  // -------------------------------------------------------------
  async function init() {
    setupEventListeners();

    // Check saved state immediately
    const savedUser = localStorage.getItem('kp_user');
    const savedToken = localStorage.getItem('kp_token');
    if (savedUser) {
      try { state.user = JSON.parse(savedUser); } catch(e){}
    }
    if (savedToken) {
      state.token = savedToken;
    }

    // Instantly reflect cached username & UI state without lag
    updateUserTag();
    updateNavVisibility();

    // Load available plans asynchronously
    await loadPlans();

    // Verify session with server if token exists
    await checkAuth();

    updateUserTag();
    updateNavVisibility();

    // Ensure wallet UPI links default to minimum ₹300
    setupWalletUpiAppLinks(300);

    // Dynamic absolute social share images for link previews
    try {
      const origin = window.location.origin;
      const fullLogoUrl = `${origin}/images/loki_hero.png`;
      document.querySelector('meta[property="og:image"]')?.setAttribute('content', fullLogoUrl);
      document.querySelector('meta[property="og:image:secure_url"]')?.setAttribute('content', fullLogoUrl);
      document.querySelector('meta[name="twitter:image"]')?.setAttribute('content', fullLogoUrl);
    } catch(e){}

    // Resume flow if user had pending request or active key
    if (state.activatedPlan && state.gameLinkData) {
      switchView('dashboard');
    } else if (state.activatedPlan) {
      switchView('gameLink');
    } else if (state.pendingRequestId) {
      startStatusPolling(state.pendingRequestId);
      switchView('status');
    } else if (state.user && !state.user.isGuest) {
      // LOGGED IN USER: Never send to auth view! Show plans & How This Works!
      switchView('plans');
    } else {
      switchView('auth');
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
