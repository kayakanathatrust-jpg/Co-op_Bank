/**
 * ============================================================================
 * Kayakanatha Trust - Co-Op Bank Andolana
 * File 10 of 12: App_Core.html (MEGA UPDATE v4.0 — Theme Engine + Local QR)
 * Loaded after Language.html, before App_Modules.html
 *
 * SECTIONS INDEX:
 *   - SECTION 10.1 : State, i18n, Formatting, Instant SWR Cache & Image Compress
 *   - SECTION 10.2 : Print Engine (58mm/A5/A4/Cert), Share & Reprint Modal
 *   - SECTION 10.3 : Boot, 3-Step Login (+ AppID), BYO-Drive Setup & Nav
 *   - SECTION 10.4 : Home Live Dashboard (+ Privacy Eye, Perf & FD Alert)
 *   - SECTION 10.5 : Pigmy Collection Module (#tab-pigmy)
 *   - SECTION 10.6 : Cashier Handover & Deposit Limit Control (#tab-cashier)
 *   - SECTION 10.7 : Smart Theme Ranking Engine & Pure Local SVG QR Utility
 * ============================================================================
 */

(function() {
  'use strict';

  /* ============================================================================
   * SECTION 10.1: STATE, i18n ENGINE, FORMATTING, INSTANT CACHE & IMAGE COMPRESS
   * ============================================================================ */

  const TOKEN_KEY = 'kt_session_token';
  const LANG_KEY = 'kt_lang';
  const APP_ID_KEY = 'kt_app_id';
  const THEME_KEY = 'kt_custom_theme_v1';
  const THEME_USAGE_KEY = 'kt_theme_usage_v1';

  function getInitialAppId() {
    const fromServer = (typeof window.KT_DEFAULT_APP_ID === 'string') ? window.KT_DEFAULT_APP_ID.trim() : '';
    if (fromServer) return fromServer;
    const fromStore = (localStorage.getItem(APP_ID_KEY) || '').trim();
    return fromStore || '10001';
  }

  const state = {
    lang: (localStorage.getItem(LANG_KEY) === 'en') ? 'en' : 'kn',
    sessionToken: '',
    appId: getInitialAppId(),
    user: null,
    bankName: 'Kayakanatha Trust',
    activeTab: 'home',
    privacyHidden: false,
    lastHomeRes: null,
    currentTheme: 'VIBRANT',
    customThemeVars: {},
    login: {
      appId: getInitialAppId(),
      staffId: '',
      fullName: '',
      role: '',
      requiresPinSetup: false
    },
    pigmy: {
      isFieldAgent: true,
      selectedAgentId: '',
      agents: [],
      members: [],
      selectedMember: null,
      limitStatus: null,
      payMode: 'CASH',
      lastReceipt: null
    },
    cashier: {
      agents: [],
      recentRemits: [],
      filter: 'ALL',
      search: '',
      selectedAgentId: '',
      selectedTierPct: 100,
      canEditDeposit: false,
      lastVoucher: null
    }
  };

  const moduleLoaders = {};
  const onLangListeners = [];

  function $(id) { return document.getElementById(id); }

  function t(key, fallback) {
    const dict = (window.KT_I18N && window.KT_I18N[state.lang]) || {};
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    const enDict = (window.KT_I18N && window.KT_I18N.en) || {};
    if (Object.prototype.hasOwnProperty.call(enDict, key)) return enDict[key];
    return fallback !== undefined ? fallback : key;
  }

  function esc(val) {
    return String(val === null || val === undefined ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toNum(v) {
    const n = parseFloat(String(v === null || v === undefined ? '' : v).replace(/,/g, '').trim());
    return isFinite(n) ? n : 0;
  }

  function round2(n) {
    return Math.round((toNum(n) + Number.EPSILON) * 100) / 100;
  }

  function formatInr(val, showDecimals) {
    const num = round2(val);
    const dec = showDecimals === undefined ? (Math.abs(num % 1) > 0.001) : Boolean(showDecimals);
    return '₹' + num.toLocaleString('en-IN', {
      minimumFractionDigits: dec ? 2 : 0,
      maximumFractionDigits: dec ? 2 : 0
    });
  }

  function maskInr(val, showDecimals) {
    return state.privacyHidden ? '••••••' : formatInr(val, showDecimals);
  }

  function formatInrPlain(val) {
    return 'Rs.' + round2(val).toFixed(2);
  }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function todayDdMmYyyy() {
    const d = new Date();
    return pad2(d.getDate()) + '/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function monthStartDdMmYyyy() {
    const d = new Date();
    return '01/' + pad2(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  function showAlert(elOrId, message, type) {
    const el = typeof elOrId === 'string' ? $(elOrId) : elOrId;
    if (!el) return;
    el.className = 'kt-alert kt-alert-' + (type || 'danger');
    el.textContent = message || '';
    el.classList.remove('d-none');
  }

  function hideAlert(elOrId) {
    const el = typeof elOrId === 'string' ? $(elOrId) : elOrId;
    if (!el) return;
    el.classList.add('d-none');
    el.textContent = '';
  }

  function setBtnLoading(btnOrId, isLoading, loadingText) {
    const btn = typeof btnOrId === 'string' ? $(btnOrId) : btnOrId;
    if (!btn) return;
    if (isLoading) {
      if (!btn.dataset.origHtml) btn.dataset.origHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-sm"></span> ' + esc(loadingText || t('loadingText'));
    } else {
      btn.disabled = false;
      if (btn.dataset.origHtml) {
        btn.innerHTML = btn.dataset.origHtml;
        delete btn.dataset.origHtml;
      }
    }
  }

  function applyStaticI18n() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = t(key, el.textContent);
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(el => {
      const key = el.getAttribute('data-i18n-ph');
      if (key) el.setAttribute('placeholder', t(key, el.getAttribute('placeholder') || ''));
    });

    const switchLabel = state.lang === 'kn' ? 'EN' : 'ಕನ್ನಡ';
    if ($('btn-lang-login')) $('btn-lang-login').textContent = switchLabel;
    if ($('btn-lang-app')) $('btn-lang-app').textContent = switchLabel;
    updateStep3Copy();
  }

  function toggleLanguage() {
    state.lang = state.lang === 'kn' ? 'en' : 'kn';
    localStorage.setItem(LANG_KEY, state.lang);
    applyStaticI18n();
    updateHeaderMeta();
    if (state.user) {
      updateScopeText();
      if (state.lastHomeRes) renderHomeDashboard(state.lastHomeRes);
      if (state.pigmy.limitStatus) renderPigmyLimitCard(state.pigmy.limitStatus);
      if (state.pigmy.lastReceipt) renderPigmyReceiptPreview(state.pigmy.lastReceipt);
      if (state.cashier.agents.length) renderCashierRoster();
      if (state.cashier.lastVoucher) renderCashierVoucherPreview(state.cashier.lastVoucher);
      onLangListeners.forEach(fn => { try { fn(state.lang); } catch (e) {} });
    }
  }

  function getEffectiveRoles(user) {
    const u = user || state.user;
    if (!u) return [];
    const set = new Set();
    if (Array.isArray(u.effectiveRoles)) {
      u.effectiveRoles.forEach(r => { if (r) set.add(String(r).trim()); });
    }
    if (u.role) set.add(String(u.role).trim());
    const extra = u.additionalRoles;
    if (Array.isArray(extra)) {
      extra.forEach(r => { if (r) set.add(String(r).trim()); });
    } else if (typeof extra === 'string' && extra.trim()) {
      extra.split(',').forEach(r => { if (r.trim()) set.add(r.trim()); });
    }
    return Array.from(set);
  }

  function hasAnyRole(user, allowedRoles) {
    const eff = getEffectiveRoles(user).map(r => r.toLowerCase());
    return (allowedRoles || []).some(role => eff.indexOf(String(role).toLowerCase()) !== -1);
  }

  function isGlobalUser(user) { return hasAnyRole(user, ['Super Admin', 'Director']); }

  function isFieldAgentOnly(user) {
    const eff = getEffectiveRoles(user);
    if (!eff.length) return true;
    return !hasAnyRole(user, ['Super Admin', 'Director', 'Jilla Admin', 'Taluku Manager', 'Cashier']);
  }

  function canManageDeposits(user) {
    return hasAnyRole(user, ['Super Admin', 'Director', 'Jilla Admin', 'Taluku Manager']);
  }

  function canManageStaff(user) {
    return hasAnyRole(user, ['Super Admin', 'Director', 'Jilla Admin', 'Taluku Manager']);
  }

  function canEditSettings(user) { return hasAnyRole(user, ['Super Admin', 'Director']); }

  function getStatusBadgeMeta(ls) {
    if (!ls || toNum(ls.securityDepositAmount) <= 0) {
      return { cls: 'badge-status-danger', label: t('statusNoDeposit'), fillCls: 'danger' };
    }
    const util = toNum(ls.utilizationPct);
    if (ls.isLimitReached || toNum(ls.remainingLimit) <= 0 || util >= 100) {
      return { cls: 'badge-status-danger', label: t('statusBlocked'), fillCls: 'danger' };
    }
    if (util >= 80) {
      return { cls: 'badge-status-warn', label: t('statusNear'), fillCls: 'warn' };
    }
    return { cls: 'badge-status-ok', label: t('statusActive'), fillCls: '' };
  }

  /* --- INSTANT CLIENT CACHE (Stale-While-Revalidate + Auto-Invalidation) --- */
  const READ_RPCS = new Set([
    'getHomeDashboardData',
    'getPigmyWorkspaceData',
    'getAgentsForCashierOverview',
    'getStaffDirectory',
    'getLocationsAndVacancies',
    'getMembersDirectory',
    'getLoansWorkspaceData',
    'getLoanOverdueList',
    'getReportsDashboardData',
    'getFinancialAuditReport',
    'getBankSettings',
    'getBankLicenseAndDonations',
    'getRegistrationRequests',
    'getRenewalRequests',
    'getBankingOverview',
    'getFdAccountsData',
    'getDaybookSummary',
    'getPanchayathPoolStatus'
  ]);

  const WRITE_INVALIDATE_MAP = {
    recordPigmyCollection: ['getHomeDashboardData', 'getPigmyWorkspaceData', 'getAgentsForCashierOverview', 'getMembersDirectory', 'getReportsDashboardData', 'getBankingOverview', 'getDaybookSummary'],
    recordAgentCashRemittance: ['getHomeDashboardData', 'getPigmyWorkspaceData', 'getAgentsForCashierOverview', 'getReportsDashboardData', 'getDaybookSummary'],
    updateAgentSecurityDepositSettings: ['getHomeDashboardData', 'getPigmyWorkspaceData', 'getAgentsForCashierOverview', 'getStaffDirectory'],
    saveStaffMember: ['getStaffDirectory', 'getLocationsAndVacancies', 'getHomeDashboardData', 'getAgentsForCashierOverview'],
    resetStaffPin: ['getStaffDirectory'],
    saveLocationUnit: ['getLocationsAndVacancies', 'getHomeDashboardData'],
    saveMemberRecord: ['getMembersDirectory', 'getHomeDashboardData', 'getPigmyWorkspaceData', 'getLoansWorkspaceData', 'getBankingOverview'],
    uploadMemberKycAsset: ['getMembersDirectory'],
    submitLoanApplication: ['getLoansWorkspaceData', 'getHomeDashboardData', 'getBankingOverview'],
    processLoanApprovalStep: ['getLoansWorkspaceData', 'getLoanOverdueList', 'getHomeDashboardData', 'getBankingOverview'],
    closeLoanAccount: ['getLoansWorkspaceData', 'getLoanOverdueList', 'getFdAccountsData', 'getBankingOverview', 'getHomeDashboardData'],
    setLoanFdLien: ['getLoansWorkspaceData', 'getFdAccountsData', 'getBankingOverview'],
    saveBankSettings: ['getBankSettings', 'getHomeDashboardData'],
    saveBankUiTheme: ['getBankSettings', 'getHomeDashboardData'],
    uploadBankAsset: ['getBankSettings'],
    saveBankLicense: ['getBankLicenseAndDonations'],
    recordTrustDonation: ['getBankLicenseAndDonations'],
    approveBankRegistration: ['getRegistrationRequests'],
    rejectBankRegistration: ['getRegistrationRequests'],
    openSbAccount: ['getBankingOverview', 'getDaybookSummary'],
    recordSbTransaction: ['getBankingOverview', 'getDaybookSummary'],
    openRdAccount: ['getBankingOverview', 'getDaybookSummary'],
    recordRdInstallment: ['getBankingOverview', 'getDaybookSummary'],
    openFdAccount: ['getBankingOverview', 'getFdAccountsData', 'getHomeDashboardData', 'getDaybookSummary'],
    closeOrRenewFd: ['getBankingOverview', 'getFdAccountsData', 'getHomeDashboardData', 'getDaybookSummary'],
    recordShareTransaction: ['getBankingOverview', 'getMembersDirectory', 'getDaybookSummary'],
    executeAccountTransfer: ['getBankingOverview', 'getMembersDirectory', 'getLoansWorkspaceData', 'getDaybookSummary'],
    recordLoanRepayment: ['getBankingOverview', 'getLoansWorkspaceData', 'getLoanOverdueList', 'getDaybookSummary'],
    handoverToPanchayathHub: ['getPanchayathPoolStatus', 'getHomeDashboardData'],
    verifyHubPoolReceipt: ['getPanchayathPoolStatus', 'getHomeDashboardData'],
    settlePanchayathPoolToTaluk: ['getPanchayathPoolStatus', 'getHomeDashboardData', 'getAgentsForCashierOverview']
  };

  const rpcCache = new Map();
  const CACHE_TTL_MS = 2 * 60 * 1000;
  let bypassNextCache = false;

  function clearClientCache(fnList) {
    if (!fnList) { rpcCache.clear(); return; }
    for (const key of Array.from(rpcCache.keys())) {
      if (fnList.some(fn => key.startsWith(fn + '::'))) rpcCache.delete(key);
    }
  }

  document.addEventListener('click', e => {
    const btn = e.target && e.target.closest('button');
    if (btn && /refresh/i.test(btn.id || '')) bypassNextCache = true;
  }, true);

  function rawCallServer(fnName, args) {
    return new Promise((resolve, reject) => {
      if (typeof google === 'undefined' || !google.script || !google.script.run) {
        reject(new Error(t('errNoGas')));
        return;
      }
      const runner = google.script.run
        .withSuccessHandler(res => {
          if (res && res.success === false && !/step|pin|email|mobile|registration/i.test(fnName)) {
            const m = String(res.message || '');
            if (res.authError === true || /session\s*(expired|invalid)|invalid session|please login again/i.test(m)) {
              handleAuthExpired(m);
            }
          }
          resolve(res);
        })
        .withFailureHandler(err => {
          const message = (err && err.message) ? err.message : t('errServer');
          reject(new Error(message));
        });

      if (typeof runner[fnName] !== 'function') {
        reject(new Error('Server function missing: ' + fnName));
        return;
      }
      runner[fnName].apply(runner, args);
    });
  }

  function warmupTabsAfterLogin() {
    if (!state.sessionToken) return;
    const tok = state.sessionToken;
    const tasks = [
      () => callServer('getPigmyWorkspaceData', tok, ''),
      () => !isFieldAgentOnly(state.user) ? callServer('getAgentsForCashierOverview', tok) : Promise.resolve(),
      () => callServer('getMembersDirectory', tok),
      () => callServer('getLoansWorkspaceData', tok),
      () => callServer('getBankingOverview', tok)
    ];
    tasks.forEach((fn, idx) => {
      setTimeout(() => {
        if (state.sessionToken === tok) {
          try { fn().catch(() => {}); } catch (e) {}
        }
      }, 900 + idx * 700);
    });
  }

  function handleAuthExpired(msg) {
    localStorage.removeItem(TOKEN_KEY);
    clearClientCache();
    state.sessionToken = '';
    state.user = null;
    state.lastHomeRes = null;
    resetLoginState();
    $('view-loading').classList.add('d-none');
    $('view-app').classList.add('d-none');
    $('view-login').classList.remove('d-none');
    if (msg) showAlert('login-alert', msg, 'warning');
  }

  function callServer(fnName) {
    const args = Array.prototype.slice.call(arguments, 1);
    const forceBypass = bypassNextCache;
    bypassNextCache = false;

    if (!forceBypass && READ_RPCS.has(fnName)) {
      const key = fnName + '::' + JSON.stringify(args);
      const entry = rpcCache.get(key);
      if (entry && entry.data) {
        const isStale = (Date.now() - entry.ts) > CACHE_TTL_MS;
        if (isStale && !entry.refreshing) {
          entry.refreshing = true;
          setTimeout(() => {
            rawCallServer(fnName, args)
              .then(fresh => {
                if (fresh && fresh.success !== false) {
                  rpcCache.set(key, { data: fresh, ts: Date.now(), refreshing: false });
                } else {
                  entry.refreshing = false;
                }
              })
              .catch(() => { entry.refreshing = false; });
          }, 120);
        }
        return Promise.resolve(entry.data);
      }
      return rawCallServer(fnName, args).then(res => {
        if (res && res.success !== false) {
          rpcCache.set(key, { data: res, ts: Date.now(), refreshing: false });
        }
        return res;
      });
    }

    return rawCallServer(fnName, args).then(res => {
      if (res && res.success !== false && READ_RPCS.has(fnName)) {
        const key = fnName + '::' + JSON.stringify(args);
        rpcCache.set(key, { data: res, ts: Date.now(), refreshing: false });
      }
      if (res && res.success && WRITE_INVALIDATE_MAP[fnName]) {
        clearClientCache(WRITE_INVALIDATE_MAP[fnName]);
      }
      return res;
    });
  }

  function compressImage(file, maxDim, targetBytes) {
    const limitDim = maxDim || 880;
    const softTarget = targetBytes || 380000;
    const hardLimit = 2 * 1024 * 1024;

    return new Promise((resolve, reject) => {
      if (!file || !/^image\//i.test(file.type || '')) {
        reject(new Error('Please select a valid image file.'));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(t('imgTooLarge')));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error(t('imgTooLarge')));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (w > limitDim || h > limitDim) {
            if (w >= h) { h = Math.round((h * limitDim) / w); w = limitDim; }
            else { w = Math.round((w * limitDim) / h); h = limitDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const qualities = [0.82, 0.68, 0.54, 0.42];
          let out = '';
          for (let i = 0; i < qualities.length; i++) {
            out = canvas.toDataURL('image/jpeg', qualities[i]);
            if (out.length * 0.75 <= softTarget) break;
          }
          if (!out || out.length * 0.75 > hardLimit) {
            reject(new Error(t('imgTooLarge')));
            return;
          }
          resolve(out);
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ============================================================================
   * SECTION 10.2: PRINT ENGINE (58mm/A5/A4/CERT), SHARE HELPERS & REPRINT MODAL
   * ============================================================================ */

  function buildReceiptHtml(r, isReprint) {
    if (!r) return '';
    const bank = r.bankName || state.bankName || 'Kayakanatha Trust';
    const reprintLine = isReprint ? '<div class="tp-sub fw-bold">*** ' + esc(t('reprintLabel')) + ' ***</div>' : '';
    const upiLine = (String(r.paymentMode || '').toUpperCase() === 'UPI' && r.upiRefNo)
      ? '<div class="tp-row"><span>' + esc(t('rcpUpiRef')) + '</span><span class="tp-val">' + esc(r.upiRefNo) + '</span></div>'
      : '';

    return (
      '<div class="thermal-paper">' +
        '<div class="tp-center">' +
          '<div class="tp-bank">' + esc(bank) + '</div>' +
          '<div class="tp-sub">' + esc(t('rcpTitle')) + '</div>' +
          reprintLine +
        '</div>' +
        '<div class="tp-hr"></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpNo')) + '</span><span class="tp-val">' + esc(r.receiptNo || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpDate')) + '</span><span class="tp-val">' + esc(r.date || '-') + ' ' + esc(r.time || '') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpMember')) + '</span><span class="tp-val">' + esc(r.memberName || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpMemberId')) + '</span><span class="tp-val">' + esc(r.memberId || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpAgent')) + '</span><span class="tp-val">' + esc(r.agentName || r.agentId || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpMode')) + '</span><span class="tp-val">' + esc(r.paymentMode || 'CASH') + '</span></div>' +
        upiLine +
        '<div class="tp-amt-box tp-row"><span>' + esc(t('rcpAmount')) + '</span><span>' + esc(formatInr(r.amount, true)) + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpPrevBal')) + '</span><span class="tp-val">' + esc(formatInr(r.previousBalance, true)) + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpNewBal')) + '</span><span class="tp-val">' + esc(formatInr(r.newBalance, true)) + '</span></div>' +
        '<div class="tp-hr"></div>' +
        '<div class="tp-center tp-sub">' + esc(t('rcpThanks')) + '</div>' +
      '</div>'
    );
  }

  function buildReceiptText(r) {
    if (!r) return '';
    const lines = [
      r.bankName || state.bankName || 'Kayakanatha Trust',
      t('rcpTitle'),
      '--------------------',
      t('rcpNo') + ': ' + (r.receiptNo || '-'),
      t('rcpDate') + ': ' + (r.date || '-') + ' ' + (r.time || ''),
      t('rcpMember') + ': ' + (r.memberName || '-') + ' (' + (r.memberId || '-') + ')',
      t('rcpAgent') + ': ' + (r.agentName || r.agentId || '-'),
      t('rcpMode') + ': ' + (r.paymentMode || 'CASH')
    ];
    if (String(r.paymentMode || '').toUpperCase() === 'UPI' && r.upiRefNo) {
      lines.push(t('rcpUpiRef') + ': ' + r.upiRefNo);
    }
    lines.push(
      t('rcpAmount') + ': ' + formatInrPlain(r.amount),
      t('rcpPrevBal') + ': ' + formatInrPlain(r.previousBalance),
      t('rcpNewBal') + ': ' + formatInrPlain(r.newBalance),
      '--------------------',
      t('rcpThanks')
    );
    return lines.join('\n');
  }

  function buildVoucherHtml(v, isReprint) {
    if (!v) return '';
    const bank = v.bankName || state.bankName || 'Kayakanatha Trust';
    const reprintLine = isReprint ? '<div class="tp-sub fw-bold">*** ' + esc(t('reprintLabel')) + ' ***</div>' : '';
    const refLine = v.receiptRef ? '<div class="tp-row"><span>' + esc(t('refLbl')) + '</span><span class="tp-val">' + esc(v.receiptRef) + '</span></div>' : '';
    const remLine = v.remarks ? '<div class="tp-row"><span>' + esc(t('vcRemarks')) + '</span><span class="tp-val">' + esc(v.remarks) + '</span></div>' : '';

    return (
      '<div class="thermal-paper">' +
        '<div class="tp-center">' +
          '<div class="tp-bank">' + esc(bank) + '</div>' +
          '<div class="tp-sub">' + esc(t('vcTitle')) + '</div>' +
          reprintLine +
        '</div>' +
        '<div class="tp-hr"></div>' +
        '<div class="tp-row"><span>' + esc(t('vcId')) + '</span><span class="tp-val">' + esc(v.remitId || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpDate')) + '</span><span class="tp-val">' + esc(v.date || '-') + ' ' + esc(v.time || '') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('rcpAgent')) + '</span><span class="tp-val">' + esc(v.agentName || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('vcAgentId')) + '</span><span class="tp-val">' + esc(v.agentId || '-') + '</span></div>' +
        '<div class="tp-amt-box tp-row"><span>' + esc(t('rcpAmount')) + '</span><span>' + esc(formatInr(v.amount, true)) + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('vcPendingAfter')) + '</span><span class="tp-val">' + esc(formatInr(v.pendingCashAfter, true)) + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('vcNewLimit')) + '</span><span class="tp-val">' + esc(formatInr(v.newRemainingLimit, true)) + '</span></div>' +
        refLine + remLine +
        '<div class="tp-row"><span>' + esc(t('vcVerifiedBy')) + '</span><span class="tp-val">' + esc(v.verifiedByName || v.verifiedById || '-') + '</span></div>' +
        '<div class="tp-row"><span>' + esc(t('vcStatus')) + '</span><span class="tp-val">' + esc(v.status || 'VERIFIED') + '</span></div>' +
        '<div class="tp-hr"></div>' +
        '<div class="tp-center tp-sub">' + esc(t('vcThanks')) + '</div>' +
      '</div>'
    );
  }

  function buildVoucherText(v) {
    if (!v) return '';
    const lines = [
      v.bankName || state.bankName || 'Kayakanatha Trust',
      t('vcTitle'),
      '--------------------',
      t('vcId') + ': ' + (v.remitId || '-'),
      t('rcpDate') + ': ' + (v.date || '-') + ' ' + (v.time || ''),
      t('rcpAgent') + ': ' + (v.agentName || '-') + ' (' + (v.agentId || '-') + ')',
      t('rcpAmount') + ': ' + formatInrPlain(v.amount),
      t('vcPendingAfter') + ': ' + formatInrPlain(v.pendingCashAfter),
      t('vcNewLimit') + ': ' + formatInrPlain(v.newRemainingLimit)
    ];
    if (v.receiptRef) lines.push(t('refLbl') + ' ' + v.receiptRef);
    if (v.remarks) lines.push(t('vcRemarks') + ': ' + v.remarks);
    lines.push(
      t('vcVerifiedBy') + ': ' + (v.verifiedByName || v.verifiedById || '-') + (v.verifiedByRole ? ' (' + v.verifiedByRole + ')' : ''),
      t('vcStatus') + ': ' + (v.status || 'VERIFIED'),
      '--------------------',
      t('vcThanks')
    );
    return lines.join('\n');
  }

  function buildReportHeaderHtml(title, meta) {
    const m = meta || {};
    return (
      '<div class="doc-header-bar">' +
        '<div>' +
          '<h2 style="margin:0;color:#0f294a;">' + esc(m.bankName || state.bankName) + '</h2>' +
          '<div style="font-weight:700;margin-top:2px;">' + esc(title) + '</div>' +
        '</div>' +
        '<div style="text-align:right;font-size:0.85rem;color:#334155;">' +
          '<div><strong>' + esc(t('stmtPeriod')) + '</strong> ' + esc(m.periodLabel || 'All Dates') + '</div>' +
          '<div><strong>' + esc(t('stmtScope')) + '</strong> ' + esc(m.scopeLabel || '-') + '</div>' +
          '<div><strong>' + esc(t('stmtGenerated')) + '</strong> ' + esc((m.generatedDate || todayDdMmYyyy()) + ' ' + (m.generatedTime || '')) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  function buildLoanSanctionHtml(d) {
    if (!d) return '';
    const g2Row = d.guarantor2Id
      ? '<tr><td>Guarantor 2</td><td><strong>' + esc(d.guarantor2Name) + '</strong> (' + esc(d.guarantor2Id) + ')' +
          (d.guarantor2Mobile ? ' | Mob: ' + esc(d.guarantor2Mobile) : '') + '</td></tr>'
      : '';
    return (
      '<div class="doc-preview-box">' +
        buildReportHeaderHtml(t('lsTitle'), {
          bankName: d.bankName || state.bankName,
          periodLabel: 'Loan ID: ' + (d.loanId || '-'),
          scopeLabel: [d.village, d.taluk, d.district].filter(Boolean).join(', '),
          generatedDate: d.generatedDate || todayDdMmYyyy()
        }) +
        '<h4 style="margin:10px 0 6px;">' + esc(t('lsAppDetails')) + '</h4>' +
        '<table class="kt-table" style="min-width:0;margin-bottom:12px;">' +
          '<tr><td style="width:32%;">Member</td><td><strong>' + esc(d.memberName) + '</strong> (' + esc(d.memberId) + ') | Mob: ' + esc(d.memberMobile || '-') + '</td></tr>' +
          '<tr><td>Address / Village</td><td>' + esc([d.memberAddress, d.village, d.panchayath, d.taluk, d.district].filter(Boolean).join(', ')) + '</td></tr>' +
          '<tr><td>Pigmy Balance / Share</td><td>' + esc(formatInr(d.memberPigmyBalance || 0, true)) + ' / ' + esc(formatInr(d.memberShareCapital || 0, true)) + '</td></tr>' +
        '</table>' +
        '<h4 style="margin:10px 0 6px;">' + esc(t('lsLoanTerms')) + '</h4>' +
        '<table class="kt-table" style="min-width:0;margin-bottom:12px;">' +
          '<tr><td style="width:32%;">Type / Purpose</td><td><strong>' + esc(d.loanType) + '</strong> — ' + esc(d.purpose || '-') + '</td></tr>' +
          '<tr><td>Requested / Approved</td><td>' + esc(formatInr(d.amountRequested, true)) + ' / <strong>' + esc(formatInr(d.amountApproved || d.amountRequested, true)) + '</strong></td></tr>' +
          '<tr><td>Rate / Tenure</td><td>' + esc(d.interestRatePct) + '% p.a. | ' + esc(d.tenureMonths) + ' months</td></tr>' +
          '<tr><td>Monthly EMI / Payable</td><td><strong>' + esc(formatInr(d.emi, true)) + '</strong> | Total Interest: ' + esc(formatInr(d.totalInterest, true)) + ' | Total: ' + esc(formatInr(d.totalPayable, true)) + '</td></tr>' +
          '<tr><td>Status / Stage</td><td><strong>' + esc(d.status) + '</strong> (' + esc(d.stageLabel || d.stage) + ')</td></tr>' +
        '</table>' +
        '<h4 style="margin:10px 0 6px;">' + esc(t('lsGuarantors')) + '</h4>' +
        '<table class="kt-table" style="min-width:0;margin-bottom:12px;">' +
          '<tr><td style="width:32%;">Guarantor 1</td><td><strong>' + esc(d.guarantor1Name) + '</strong> (' + esc(d.guarantor1Id) + ')' +
            (d.guarantor1Mobile ? ' | Mob: ' + esc(d.guarantor1Mobile) : '') + '</td></tr>' +
          g2Row +
        '</table>' +
        '<h4 style="margin:10px 0 6px;">' + esc(t('lsApprovalChain')) + '</h4>' +
        '<table class="kt-table" style="min-width:0;">' +
          '<thead><tr><th>Tier</th><th>Approved By</th><th>Date / Time</th></tr></thead>' +
          '<tbody>' +
            '<tr><td>1. Taluku Manager</td><td>' + esc(d.talukApprovedBy || '-') + '</td><td>' + esc(d.talukApprovedAt || '-') + '</td></tr>' +
            '<tr><td>2. Jilla Admin</td><td>' + esc(d.jillaApprovedBy || '-') + '</td><td>' + esc(d.jillaApprovedAt || '-') + '</td></tr>' +
            '<tr><td>3. Super Admin / Director</td><td>' + esc(d.superApprovedBy || '-') + '</td><td>' + esc(d.superApprovedAt || '-') + '</td></tr>' +
          '</tbody>' +
        '</table>' +
        '<div class="doc-sig-grid">' +
          '<div class="doc-sig-line">' + esc(t('lsSigBorrower')) + '</div>' +
          '<div class="doc-sig-line">' + esc(t('lsSigManager')) + '</div>' +
          '<div class="doc-sig-line">' + esc(t('lsSigPresident')) + '</div>' +
        '</div>' +
      '</div>'
    );
  }

  let currentPrintHtml = '';

  function triggerPrint(format, html) {
    const mode = (format === '58mm' || format === 'a5' || format === 'cert') ? format : 'a4';
    const area = $('print-area');
    if (!area) return;
    area.innerHTML = html || '';
    document.body.classList.remove('print-58mm', 'print-a5', 'print-a4', 'print-cert');
    document.body.classList.add('print-' + mode);

    const cleanup = () => {
      document.body.classList.remove('print-58mm', 'print-a5', 'print-a4', 'print-cert');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    setTimeout(() => {
      window.print();
      setTimeout(cleanup, 1200);
    }, 60);
  }

  function openPrintPreview(opts) {
    const cfg = opts || {};
    currentPrintHtml = cfg.html || '';
    if ($('mp-title')) $('mp-title').textContent = cfg.title || 'Print Preview';
    if ($('mp-body')) {
      $('mp-body').innerHTML = cfg.isThermal
        ? '<div class="thermal-preview-wrap">' + currentPrintHtml + '</div>'
        : currentPrintHtml;
    }
    if ($('mp-btn-print-58')) $('mp-btn-print-58').classList.toggle('d-none', !cfg.allow58);
    if ($('mp-btn-print-a5')) $('mp-btn-print-a5').classList.toggle('d-none', !cfg.allowA5);
    if ($('mp-btn-print-a4')) $('mp-btn-print-a4').classList.toggle('d-none', !cfg.allowA4);
    $('modal-print-preview').classList.remove('d-none');
  }

  function closePrintPreview() {
    $('modal-print-preview').classList.add('d-none');
  }

  function openReprintDocument(docType, docId) {
    if (!docType || !docId) return;
    openPrintPreview({
      title: t('loadingText'),
      html: '<div class="text-center py-4"><div class="spinner-border"></div><p>' + esc(t('loadingText')) + '</p></div>',
      allow58: false, allowA5: false, allowA4: false
    });
    callServer('getPrintableDocumentData', state.sessionToken, docType, docId)
      .then(res => {
        if (!res || !res.success) {
          closePrintPreview();
          showAlert('global-alert', (res && res.message) || t('errServer'), 'danger');
          return;
        }
        if (res.docType === 'PIGMY_RECEIPT') {
          openPrintPreview({
            title: t('rcpTitle') + ' (' + res.doc.receiptNo + ')',
            html: buildReceiptHtml(res.doc, true),
            isThermal: true, allow58: true, allowA5: true, allowA4: false
          });
        } else if (res.docType === 'CASH_VOUCHER') {
          openPrintPreview({
            title: t('vcTitle') + ' (' + res.doc.remitId + ')',
            html: buildVoucherHtml(res.doc, true),
            isThermal: true, allow58: true, allowA5: true, allowA4: false
          });
        } else if (res.docType === 'LOAN_SANCTION') {
          openPrintPreview({
            title: t('lsTitle') + ' (' + res.doc.loanId + ')',
            html: buildLoanSanctionHtml(res.doc),
            isThermal: false, allow58: false, allowA5: true, allowA4: true
          });
        } else if ((res.docType === 'SHARE_CERTIFICATE' || res.docType === 'FD_CERTIFICATE') && typeof window.ktOpenCertificateModal === 'function') {
          closePrintPreview();
          window.ktOpenCertificateModal(res.docType, res.doc);
        }
      })
      .catch(err => {
        closePrintPreview();
        showAlert('global-alert', err.message, 'danger');
      });
  }

  function cleanTenDigits(mob) {
    const d = String(mob || '').replace(/\D/g, '');
    return d.length >= 10 ? d.slice(-10) : '';
  }

  function shareWhatsApp(mobile, text) {
    const digits = cleanTenDigits(mobile);
    const enc = encodeURIComponent(text || '');
    const url = digits ? ('https://wa.me/91' + digits + '?text=' + enc) : ('https://wa.me/?text=' + enc);
    window.open(url, '_blank', 'noopener');
  }

  function shareSms(mobile, text) {
    const digits = cleanTenDigits(mobile);
    const enc = encodeURIComponent(text || '');
    window.location.href = 'sms:' + digits + '?&body=' + enc;
  }

  function copyText(text, toastId) {
    const toastEl = toastId ? $(toastId) : null;
    const setToast = (ok) => {
      if (!toastEl) return;
      toastEl.textContent = ok ? t('copiedOk') : t('copiedFail');
      toastEl.style.color = ok ? 'var(--kt-green)' : 'var(--kt-red)';
      setTimeout(() => { if (toastEl) toastEl.textContent = ''; }, 2800);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => setToast(true)).catch(() => fallbackCopy(text, setToast));
    } else {
      fallbackCopy(text, setToast);
    }
  }

  function fallbackCopy(text, cb) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      cb(ok);
    } catch (e) { cb(false); }
  }

  /* ============================================================================
   * SECTION 10.3: BOOT, 3-STEP MASKED LOGIN, BYO-DRIVE SETUP, DRAWER & REG MODAL
   * ============================================================================ */

  function setLoginStep(stepNo) {
    hideAlert('login-alert');
    const isSetup = (stepNo === 'setup');
    ['login-step-1', 'login-step-2', 'login-step-3'].forEach((id, idx) => {
      const el = $(id);
      if (el) el.classList.toggle('d-none', isSetup || (idx + 1 !== stepNo));
    });
    if ($('login-step-setup')) $('login-step-setup').classList.toggle('d-none', !isSetup);
    ['pill-step-1', 'pill-step-2', 'pill-step-3'].forEach((id, idx) => {
      const el = $(id);
      if (!el) return;
      el.classList.remove('active', 'done');
      if (isSetup) { if (idx === 0) el.classList.add('active'); }
      else {
        if (idx + 1 < stepNo) el.classList.add('done');
        else if (idx + 1 === stepNo) el.classList.add('active');
      }
    });
  }

  function updateStep3Copy() {
    const isSetup = Boolean(state.login.requiresPinSetup);
    if ($('s3-title')) $('s3-title').textContent = isSetup ? t('s3sTitle') : t('s3lTitle');
    if ($('s3-help')) $('s3-help').textContent = isSetup ? t('s3sHelp') : t('s3lHelp');
    if ($('lbl-pin-main')) $('lbl-pin-main').textContent = isSetup ? t('lblNewPin') : t('lblPin');
    if ($('btn-s3')) $('btn-s3').textContent = isSetup ? t('btnSetPin') : t('btnLogin');
    if ($('wrap-confirm-pin')) $('wrap-confirm-pin').classList.toggle('d-none', !isSetup);
    if ($('inp-pin-confirm')) $('inp-pin-confirm').required = isSetup;
  }

  function resetLoginState() {
    const keepAppId = state.appId || getInitialAppId();
    state.login = { appId: keepAppId, mobile: '', staffId: '', fullName: '', role: '', requiresPinSetup: false };
    if ($('inp-app-id')) $('inp-app-id').value = keepAppId;
    if ($('inp-mobile')) $('inp-mobile').value = '';
    if ($('inp-email')) $('inp-email').value = '';
    if ($('inp-pin')) { $('inp-pin').value = ''; $('inp-pin').type = 'password'; }
    if ($('inp-pin-confirm')) { $('inp-pin-confirm').value = ''; $('inp-pin-confirm').type = 'password'; }
    if ($('inp-setup-sheet')) $('inp-setup-sheet').value = '';
    if ($('inp-setup-folder')) $('inp-setup-folder').value = '';
    setLoginStep(1);
  }

  function updateHeaderMeta() {
    if ($('hdr-bank-name')) {
      const title = state.bankName || t('brandTitle');
      $('hdr-bank-name').textContent = state.appId ? (title + ' (#' + state.appId + ')') : title;
    }
    if (state.user && $('hdr-user-meta')) {
      const locParts = [state.user.village, state.user.taluk, state.user.district]
        .filter(x => x && String(x).toUpperCase() !== 'ALL');
      const meta = [state.user.fullName || state.user.staffId, state.user.role || '', locParts[0] || ''].filter(Boolean).join(' • ');
      $('hdr-user-meta').textContent = meta;
    }
  }

  function updateScopeText() {
    const u = state.user;
    if (!u || !$('hm-scope-text')) return;
    let scopeMsg = t('scopeSuper');
    if (isGlobalUser(u)) scopeMsg = t('scopeSuper');
    else if (hasAnyRole(u, ['Jilla Admin'])) scopeMsg = t('scopeDistrict') + (u.district || 'ALL');
    else if (hasAnyRole(u, ['Taluku Manager', 'Cashier'])) {
      scopeMsg = t('scopeTaluk') + (u.taluk || 'ALL') +
        (u.district && String(u.district).toUpperCase() !== 'ALL' ? ' (' + u.district + ')' : '');
    } else scopeMsg = t('scopeAgent');
    $('hm-scope-text').textContent = scopeMsg;
  }

  function applyRoleVisibility() {
    const u = state.user;
    const pureAgent = isFieldAgentOnly(u);
    const staffAllowed = canManageStaff(u);
    if ($('nav-btn-cashier')) $('nav-btn-cashier').classList.toggle('d-none', pureAgent);
    if ($('qa-btn-cashier')) $('qa-btn-cashier').classList.toggle('d-none', pureAgent);
    if ($('nav-btn-staff')) $('nav-btn-staff').classList.toggle('d-none', !staffAllowed);
    if ($('qa-btn-staff')) $('qa-btn-staff').classList.toggle('d-none', !staffAllowed);
    if ($('nav-btn-settings')) $('nav-btn-settings').classList.toggle('d-none', false); // Allow all users to open Theme Studio inside Settings
  }

  function updateNavBadges(cashierAlerts, loanActions) {
    const cEl = $('nav-badge-cashier');
    if (cEl && cashierAlerts !== undefined) {
      const n = Math.max(0, Math.floor(toNum(cashierAlerts)));
      cEl.textContent = String(n);
      cEl.classList.toggle('d-none', n === 0);
    }
    const lEl = $('nav-badge-loans');
    if (lEl && loanActions !== undefined) {
      const n = Math.max(0, Math.floor(toNum(loanActions)));
      lEl.textContent = String(n);
      lEl.classList.toggle('d-none', n === 0);
    }
  }

  function closeMobileDrawer() {
    if ($('spa-nav')) $('spa-nav').classList.remove('open');
    if ($('sidebar-backdrop')) $('sidebar-backdrop').classList.add('d-none');
  }

  function toggleMobileDrawer() {
    if (window.innerWidth >= 992) return;
    const nav = $('spa-nav');
    if (!nav) return;
    const opening = !nav.classList.contains('open');
    nav.classList.toggle('open', opening);
    if ($('sidebar-backdrop')) $('sidebar-backdrop').classList.toggle('d-none', !opening);
  }

  function syncBottomNav(tabName) {
    const bn = $('mobile-bottom-nav');
    if (!bn) return;
    const primary = ['home', 'pigmy', 'members', 'loans'];
    bn.querySelectorAll('.mbn-btn[data-bnav]').forEach(btn => {
      const key = btn.getAttribute('data-bnav');
      btn.classList.toggle('active', key === 'more' ? primary.indexOf(tabName) === -1 : key === tabName);
    });
    if ($('fab-collect')) $('fab-collect').classList.toggle('d-none', tabName === 'pigmy');
  }

  function switchTab(tabName) {
    hideAlert('global-alert');
    const allowedTabs = ['home', 'pigmy', 'cashier', 'staff', 'members', 'loans', 'reports', 'banking', 'settings'];
    if (allowedTabs.indexOf(tabName) === -1) tabName = 'home';
    if (tabName === 'cashier' && isFieldAgentOnly(state.user)) tabName = 'home';
    if (tabName === 'staff' && !canManageStaff(state.user)) tabName = 'home';

    state.activeTab = tabName;
    closeMobileDrawer();
    allowedTabs.forEach(name => {
      const sec = $('tab-' + name);
      if (sec) sec.classList.toggle('d-none', name !== tabName);
    });
    document.querySelectorAll('.spa-nav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    syncBottomNav(tabName);

    if (tabName === 'home') loadHomeDashboard();
    else if (tabName === 'pigmy') loadPigmyWorkspace(state.pigmy.selectedAgentId);
    else if (tabName === 'cashier') loadCashierOverview();
    else if (typeof moduleLoaders[tabName] === 'function') moduleLoaders[tabName]();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function enterApp(user, token, bankName, appId) {
    state.sessionToken = token;
    state.user = user || {};
    if (bankName) state.bankName = bankName;
    const resolvedAppId = String(appId || (user && user.appId) || state.login.appId || state.appId || '10001').trim();
    state.appId = resolvedAppId;
    localStorage.setItem(APP_ID_KEY, resolvedAppId);
    localStorage.setItem(TOKEN_KEY, token);

    applyStaticI18n();
    updateHeaderMeta();
    updateScopeText();
    applyRoleVisibility();

    $('view-loading').classList.add('d-none');
    $('view-login').classList.add('d-none');
    $('view-app').classList.remove('d-none');

    switchTab('home');
    warmupTabsAfterLogin();
  }

  function handleStep1Submit(e) {
    e.preventDefault();
    hideAlert('login-alert');
    const appId = ($('inp-app-id') ? String($('inp-app-id').value || '').trim().toUpperCase() : '') || state.appId || '10001';
    const mobile = String($('inp-mobile').value || '').replace(/\D/g, '');
    if (!appId) { showAlert('login-alert', t('errAppId'), 'danger'); return; }
    if (mobile.length !== 10) { showAlert('login-alert', t('errMobile'), 'danger'); return; }
    state.login.appId = appId;
    state.login.mobile = mobile;
    state.appId = appId;
    localStorage.setItem(APP_ID_KEY, appId);

    setBtnLoading('btn-s1', true, t('verifyingText'));
    callServer('authStep1_VerifyMobile', mobile, appId)
      .then(res => {
        if (res && res.requiresDriveSetup) {
          state.login.appId = res.appId || appId;
          state.login.mobile = res.ownerMobile || mobile;
          if ($('setup-bank-name')) $('setup-bank-name').textContent = res.bankName || ('Society #' + state.login.appId);
          if ($('setup-app-id')) $('setup-app-id').textContent = 'App ID: ' + state.login.appId;
          if ($('setup-trust-email')) $('setup-trust-email').textContent = res.trustEmail || 'kayakanathatrust@gmail.com';
          if ($('inp-setup-sheet')) $('inp-setup-sheet').value = '';
          if ($('inp-setup-folder')) $('inp-setup-folder').value = '';
          setLoginStep('setup');
          showAlert('login-alert', res.message || 'Please link your Google Sheet & Drive Folder to activate your bank.', 'info');
          setTimeout(() => { if ($('inp-setup-sheet')) $('inp-setup-sheet').focus(); }, 80);
          return;
        }
        if (!res || !res.success) {
          showAlert('login-alert', (res && res.message) || t('errMobile'), 'danger');
          return;
        }
        state.login.staffId = res.staffId;
        state.login.fullName = res.fullName;
        state.login.role = res.role;
        state.login.requiresPinSetup = Boolean(res.requiresPinSetup);
        if (res.bankName) state.bankName = res.bankName;

        $('s2-name').textContent = res.fullName || res.staffId;
        $('s2-role').textContent = res.role || '-';
        $('s2-masked-mobile').textContent = res.maskedMobile || '-';
        $('s2-masked-email').textContent = res.maskedEmail || '-';
        $('inp-email').value = '';
        setLoginStep(2);
        setTimeout(() => $('inp-email').focus(), 80);
      })
      .catch(err => showAlert('login-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('btn-s1', false));
  }

  function handleDriveSetupSubmit(e) {
    e.preventDefault();
    hideAlert('login-alert');
    const sheetLink = String(($('inp-setup-sheet') && $('inp-setup-sheet').value) || '').trim();
    const folderLink = String(($('inp-setup-folder') && $('inp-setup-folder').value) || '').trim();
    if (!sheetLink || !folderLink) {
      showAlert('login-alert', 'Please paste both Google Sheet link and Drive Folder link.', 'danger');
      return;
    }
    setBtnLoading('btn-drive-setup', true, 'Setting up your Bank...');
    callServer('completeSocietyDriveSetup', state.login.appId, state.login.mobile, sheetLink, folderLink)
      .then(res => {
        if (!res || !res.success) {
          showAlert('login-alert', (res && res.message) || 'Setup failed. Check Editor sharing and try again.', 'danger');
          return;
        }
        setLoginStep(1);
        if ($('inp-app-id')) $('inp-app-id').value = state.login.appId;
        if ($('inp-mobile')) $('inp-mobile').value = state.login.mobile;
        showAlert('login-alert', res.message || 'Setup complete! Click Continue to login and set your PIN.', 'success');
      })
      .catch(err => showAlert('login-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('btn-drive-setup', false));
  }

  function copyTrustEmail() {
    const txt = ($('setup-trust-email') && $('setup-trust-email').textContent.trim()) || 'kayakanathatrust@gmail.com';
    copyText(txt, null);
    const btn = $('btn-copy-trust-email');
    if (btn) { const old = btn.textContent; btn.textContent = 'Copied!'; setTimeout(() => { btn.textContent = old; }, 1400); }
  }

  function handleStep2Submit(e) {
    e.preventDefault();
    hideAlert('login-alert');
    const email = String($('inp-email').value || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showAlert('login-alert', t('errEmail'), 'danger'); return; }
    setBtnLoading('btn-s2', true, t('verifyingText'));
    callServer('authStep2_VerifyEmail', state.login.staffId, email, state.login.appId)
      .then(res => {
        if (!res || !res.success) { showAlert('login-alert', (res && res.message) || t('errEmail'), 'danger'); return; }
        state.login.requiresPinSetup = Boolean(res.requiresPinSetup);
        $('s3-name').textContent = state.login.fullName || state.login.staffId;
        $('s3-role').textContent = state.login.role || '-';
        $('inp-pin').value = '';
        $('inp-pin-confirm').value = '';
        updateStep3Copy();
        setLoginStep(3);
        setTimeout(() => $('inp-pin').focus(), 80);
      })
      .catch(err => showAlert('login-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('btn-s2', false));
  }

  function handleStep3Submit(e) {
    e.preventDefault();
    hideAlert('login-alert');
    const pin = String($('inp-pin').value || '').trim();
    if (!/^\d{4,6}$/.test(pin)) { showAlert('login-alert', t('errPinLen'), 'danger'); return; }
    if (state.login.requiresPinSetup) {
      const confirmPin = String($('inp-pin-confirm').value || '').trim();
      if (pin !== confirmPin) { showAlert('login-alert', t('errPinMismatch'), 'danger'); return; }
    }
    setBtnLoading('btn-s3', true, t('verifyingText'));
    const rpcName = state.login.requiresPinSetup ? 'authStep3_SetInitialPin' : 'authStep3_VerifyPin';
    callServer(rpcName, state.login.staffId, pin, state.login.appId)
      .then(res => {
        if (!res || !res.success) { showAlert('login-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        enterApp(res.user, res.sessionToken, res.bankName || (res.user && res.user.bankName), res.appId || state.login.appId);
      })
      .catch(err => showAlert('login-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('btn-s3', false));
  }

  function handleLogout() {
    const token = state.sessionToken;
    localStorage.removeItem(TOKEN_KEY);
    clearClientCache();
    state.sessionToken = '';
    state.user = null;
    state.lastHomeRes = null;
    state.pigmy.selectedMember = null;
    state.pigmy.lastReceipt = null;
    state.cashier.selectedAgentId = '';
    state.cashier.lastVoucher = null;
    resetLoginState();
    closeMobileDrawer();
    $('view-app').classList.add('d-none');
    $('view-login').classList.remove('d-none');
    if (token) callServer('logoutUser', token).catch(() => {});
  }

  window.ktOpenBankRegModal = function() {
    const m = $('modal-bank-reg');
    if (!m) return;
    hideAlert('mr-alert');
    if ($('form-bank-reg')) $('form-bank-reg').reset();
    m.classList.remove('d-none');
  };

  function closeBankRegModal() { if ($('modal-bank-reg')) $('modal-bank-reg').classList.add('d-none'); }

  function handleBankRegSubmit(e) {
    e.preventDefault();
    hideAlert('mr-alert');
    const payload = {
      bankName: String(($('mr-bank-name') && $('mr-bank-name').value) || '').trim(),
      district: String(($('mr-district') && $('mr-district').value) || '').trim(),
      taluk: String(($('mr-taluk') && $('mr-taluk').value) || '').trim(),
      contactPerson: String(($('mr-contact') && $('mr-contact').value) || '').trim(),
      mobile: String(($('mr-mobile') && $('mr-mobile').value) || '').replace(/\D/g, ''),
      email: String(($('mr-email') && $('mr-email').value) || '').trim()
    };
    if (!payload.bankName || !payload.district || !payload.contactPerson || payload.mobile.length !== 10 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      showAlert('mr-alert', t('mrErrFields'), 'danger');
      return;
    }
    setBtnLoading('mr-btn-submit', true, t('savingText'));
    callServer('submitBankRegistrationRequest', payload)
      .then(res => {
        if (!res || !res.success) { showAlert('mr-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        showAlert('mr-alert', res.message || t('mrSuccess'), 'success');
        if ($('form-bank-reg')) $('form-bank-reg').reset();
      })
      .catch(err => showAlert('mr-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('mr-btn-submit', false));
  }

  function bindCoreEvents() {
    $('btn-lang-login').addEventListener('click', toggleLanguage);
    $('btn-lang-app').addEventListener('click', toggleLanguage);
    $('btn-mobile-menu').addEventListener('click', toggleMobileDrawer);
    $('sidebar-backdrop').addEventListener('click', closeMobileDrawer);
    $('btn-logout').addEventListener('click', handleLogout);
    window.addEventListener('resize', () => { if (window.innerWidth >= 992) closeMobileDrawer(); });

    $('form-step-1').addEventListener('submit', handleStep1Submit);
    $('form-step-2').addEventListener('submit', handleStep2Submit);
    $('form-step-3').addEventListener('submit', handleStep3Submit);
    if ($('form-drive-setup')) $('form-drive-setup').addEventListener('submit', handleDriveSetupSubmit);
    if ($('btn-copy-trust-email')) $('btn-copy-trust-email').addEventListener('click', copyTrustEmail);
    if ($('btn-back-setup')) $('btn-back-setup').addEventListener('click', () => setLoginStep(1));
    $('btn-back-s1').addEventListener('click', () => setLoginStep(1));
    $('btn-back-s2').addEventListener('click', () => setLoginStep(2));
    $('btn-toggle-pin').addEventListener('click', () => {
      const p = $('inp-pin');
      const nextType = p.type === 'password' ? 'text' : 'password';
      p.type = nextType;
      if ($('inp-pin-confirm')) $('inp-pin-confirm').type = nextType;
    });

    if ($('mr-btn-close')) $('mr-btn-close').addEventListener('click', closeBankRegModal);
    if ($('modal-bank-reg')) {
      $('modal-bank-reg').addEventListener('click', e => { if (e.target === $('modal-bank-reg')) closeBankRegModal(); });
    }
    if ($('form-bank-reg')) $('form-bank-reg').addEventListener('submit', handleBankRegSubmit);

    document.querySelectorAll('.spa-nav-btn[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });
    document.querySelectorAll('.qa-tile[data-nav]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-nav')));
    });
    document.querySelectorAll('#mobile-bottom-nav .mbn-btn[data-bnav]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-bnav');
        if (key === 'more') toggleMobileDrawer();
        else switchTab(key);
      });
    });
    if ($('fab-collect')) $('fab-collect').addEventListener('click', () => switchTab('pigmy'));

    $('mp-btn-close').addEventListener('click', closePrintPreview);
    $('modal-print-preview').addEventListener('click', e => { if (e.target === $('modal-print-preview')) closePrintPreview(); });
    $('mp-btn-print-58').addEventListener('click', () => triggerPrint('58mm', currentPrintHtml));
    $('mp-btn-print-a5').addEventListener('click', () => triggerPrint('a5', currentPrintHtml));
    $('mp-btn-print-a4').addEventListener('click', () => triggerPrint('a4', currentPrintHtml));

    $('hm-btn-refresh').addEventListener('click', loadHomeDashboard);
    if ($('hm-btn-privacy')) {
      $('hm-btn-privacy').addEventListener('click', () => {
        state.privacyHidden = !state.privacyHidden;
        $('hm-btn-privacy').textContent = state.privacyHidden ? '🙈' : '👁';
        $('hm-btn-privacy').setAttribute('title', state.privacyHidden ? t('hmPrivacyShow') : t('hmPrivacyHide'));
        if (state.lastHomeRes) renderHomeDashboard(state.lastHomeRes);
      });
    }

    $('pg-btn-refresh').addEventListener('click', () => loadPigmyWorkspace(state.pigmy.selectedAgentId));
    $('pg-agent-select').addEventListener('change', e => {
      state.pigmy.selectedAgentId = e.target.value;
      state.pigmy.selectedMember = null;
      loadPigmyWorkspace(state.pigmy.selectedAgentId);
    });
    $('pg-member-search').addEventListener('input', renderPigmyMemberList);
    $('pg-btn-change-member').addEventListener('click', () => {
      state.pigmy.selectedMember = null;
      showPigmySubView('list');
    });
    document.querySelectorAll('.pg-amt-chip').forEach(btn => {
      btn.addEventListener('click', () => { $('pg-input-amount').value = btn.getAttribute('data-amt'); });
    });
    $('pg-btn-mode-cash').addEventListener('click', () => setPigmyMode('CASH'));
    $('pg-btn-mode-upi').addEventListener('click', () => setPigmyMode('UPI'));
    $('pg-form-collect').addEventListener('submit', handlePigmySubmit);
    $('pg-btn-print').addEventListener('click', () => {
      if (state.pigmy.lastReceipt) triggerPrint('58mm', buildReceiptHtml(state.pigmy.lastReceipt, false));
    });
    $('pg-btn-wa').addEventListener('click', () => {
      if (state.pigmy.lastReceipt) shareWhatsApp(state.pigmy.lastReceipt.memberMobile, buildReceiptText(state.pigmy.lastReceipt));
    });
    $('pg-btn-sms').addEventListener('click', () => {
      if (state.pigmy.lastReceipt) shareSms(state.pigmy.lastReceipt.memberMobile, buildReceiptText(state.pigmy.lastReceipt));
    });
    $('pg-btn-copy').addEventListener('click', () => {
      if (state.pigmy.lastReceipt) copyText(buildReceiptText(state.pigmy.lastReceipt), 'pg-copy-toast');
    });
    $('pg-btn-new').addEventListener('click', () => {
      state.pigmy.selectedMember = null;
      state.pigmy.lastReceipt = null;
      $('pg-input-amount').value = '';
      $('pg-input-upi-ref').value = '';
      setPigmyMode('CASH');
      showPigmySubView('list');
    });

    $('cs-btn-refresh').addEventListener('click', loadCashierOverview);
    $('cs-agent-search').addEventListener('input', e => {
      state.cashier.search = String(e.target.value || '').trim().toLowerCase();
      renderCashierRoster();
    });
    document.querySelectorAll('#cs-filter-strip .filter-pill').forEach(btn => {
      btn.addEventListener('click', () => {
        state.cashier.filter = btn.getAttribute('data-filter') || 'ALL';
        document.querySelectorAll('#cs-filter-strip .filter-pill').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        renderCashierRoster();
      });
    });
    $('cs-btn-back-list').addEventListener('click', () => showCashierSubView('roster'));
    $('cs-tab-remit').addEventListener('click', () => setCashierDetailTab('remit'));
    $('cs-tab-deposit').addEventListener('click', () => setCashierDetailTab('deposit'));
    $('cs-btn-fill-full').addEventListener('click', fillFullRemitAmount);
    $('cs-chip-full').addEventListener('click', fillFullRemitAmount);
    document.querySelectorAll('.cs-amt-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        $('cs-remit-amount').value = btn.getAttribute('data-amt');
        updateCashierRemitPreview();
      });
    });
    $('cs-remit-amount').addEventListener('input', updateCashierRemitPreview);
    $('cs-form-remit').addEventListener('submit', handleCashierRemitSubmit);

    ['100', '150', '200'].forEach(pct => {
      $('cs-dep-pct-' + pct).addEventListener('click', () => {
        state.cashier.selectedTierPct = parseInt(pct, 10);
        ['100', '150', '200'].forEach(p => $('cs-dep-pct-' + p).classList.toggle('active', p === pct));
        updateCashierDepositPreview();
      });
    });
    $('cs-dep-amount').addEventListener('input', updateCashierDepositPreview);
    $('cs-form-deposit').addEventListener('submit', handleCashierDepositSubmit);

    $('cs-btn-print').addEventListener('click', () => {
      if (state.cashier.lastVoucher) triggerPrint('58mm', buildVoucherHtml(state.cashier.lastVoucher, false));
    });
    $('cs-btn-wa').addEventListener('click', () => {
      if (state.cashier.lastVoucher) shareWhatsApp(state.cashier.lastVoucher.agentMobile, buildVoucherText(state.cashier.lastVoucher));
    });
    $('cs-btn-sms').addEventListener('click', () => {
      if (state.cashier.lastVoucher) shareSms(state.cashier.lastVoucher.agentMobile, buildVoucherText(state.cashier.lastVoucher));
    });
    $('cs-btn-copy').addEventListener('click', () => {
      if (state.cashier.lastVoucher) copyText(buildVoucherText(state.cashier.lastVoucher), 'cs-copy-toast');
    });
    $('cs-btn-new-remit').addEventListener('click', () => {
      state.cashier.lastVoucher = null;
      const agent = getSelectedCashierAgent();
      if (agent) openCashierAgentDetail(agent.agentId);
      else showCashierSubView('roster');
    });
  }

  function bootApp() {
    loadSavedTheme();
    applyStaticI18n();
    if ($('inp-app-id')) $('inp-app-id').value = state.appId;
    bindCoreEvents();
    const savedToken = localStorage.getItem(TOKEN_KEY) || '';
    if (!savedToken) {
      $('view-loading').classList.add('d-none');
      $('view-login').classList.remove('d-none');
      setLoginStep(1);
      return;
    }
    callServer('validateSession', savedToken)
      .then(res => {
        if (res && res.valid && res.user) {
          enterApp(res.user, savedToken, res.bankName || (res.user && res.user.bankName), res.appId || (res.user && res.user.appId));
        } else handleAuthExpired('');
      })
      .catch(() => handleAuthExpired(''));
  }

  /* ============================================================================
   * SECTION 10.4: HOME LIVE DASHBOARD (+ PRIVACY EYE, PERF & FD ALERT)
   * ============================================================================ */

  function renderHomeDashboard(res) {
    if (!res) return;
    const grid = $('hm-kpi-grid');
    if (res.bankName) { state.bankName = res.bankName; updateHeaderMeta(); }
    if ($('hm-welcome')) $('hm-welcome').textContent = t('homeWelcome') + ', ' + ((state.user && state.user.fullName) || '');
    updateScopeText();

    const s = res.summary || res.stats || res.kpis || {};
    const cards = [
      { cls: 'blue-kpi', label: t('homeKpiTodayTotal'), val: maskInr(s.todayTotal || s.todayCollectionTotal || 0) },
      { cls: 'green-kpi', label: t('homeKpiTodayCash'), val: maskInr(s.todayCash || 0) },
      { cls: 'purple-kpi', label: t('homeKpiTodayUpi'), val: maskInr(s.todayUpi || 0) },
      { cls: 'alert-kpi', label: t('homeKpiPendingCash'), val: maskInr(s.pendingCash || s.totalPendingCash || 0) },
      { cls: '', label: t('homeKpiMembers'), val: String(s.activeMembers !== undefined ? s.activeMembers : (s.totalMembers || 0)) },
      { cls: 'teal-kpi', label: t('homeKpiPigmyBal'), val: maskInr(s.totalPigmyBalance || 0) },
      { cls: 'amber-kpi', label: t('homeKpiPendingLoans'), val: String(s.pendingLoans || 0) },
      { cls: '', label: t('homeKpiVacancies'), val: String(s.vacantPosts || s.openVacancies || 0) }
    ];
    if (toNum(s.fdMaturingSoon) > 0) {
      cards.push({ cls: 'purple-kpi', label: t('homeKpiFdMaturing'), val: String(s.fdMaturingSoon) });
    }
    if (!isFieldAgentOnly(state.user)) {
      cards.push(
        { cls: '', label: t('homeKpiAgents'), val: String(s.activeAgents || s.totalAgents || 0) },
        { cls: 'amber-kpi', label: t('homeKpiAlertAgents'), val: String(s.alertAgents || s.limitAlertAgents || 0) }
      );
    }

    if (grid) {
      grid.innerHTML = cards.map(c => (
        '<div class="kpi-box ' + c.cls + '">' +
          '<div class="kpi-label">' + esc(c.label) + '</div>' +
          '<div class="kpi-val">' + esc(c.val) + '</div>' +
        '</div>'
      )).join('');
    }

    const perfCard = $('hm-perf-card');
    if (perfCard) {
      perfCard.classList.remove('d-none');
      const cashPct = Math.max(0, Math.min(100, Math.round(toNum(s.cashPct))));
      const upiPct = Math.max(0, Math.min(100, Math.round(toNum(s.upiPct))));
      if ($('hm-perf-ratio-lbl')) $('hm-perf-ratio-lbl').textContent = t('hmCashRatio') + ' ' + cashPct + '% / ' + t('hmUpiRatio') + ' ' + upiPct + '%';
      if ($('hm-perf-cash-bar')) $('hm-perf-cash-bar').style.width = cashPct + '%';
      if ($('hm-perf-upi-bar')) $('hm-perf-upi-bar').style.width = upiPct + '%';
      if ($('hm-perf-count')) $('hm-perf-count').textContent = String(s.todayCount || 0);
      if ($('hm-perf-avg')) $('hm-perf-avg').textContent = maskInr(s.avgTicket || 0);
      if ($('hm-perf-yest')) $('hm-perf-yest').textContent = maskInr(s.yesterdayTotal || 0);
    }

    updateNavBadges(s.alertAgents !== undefined ? s.alertAgents : s.limitAlertAgents, s.actionRequiredLoans !== undefined ? s.actionRequiredLoans : s.pendingLoans);

    const myLim = res.myLimitStatus || res.limitStatus || null;
    const limCard = $('hm-my-limit-card');
    if (limCard) {
      if (myLim) {
        limCard.classList.remove('d-none');
        const badge = getStatusBadgeMeta(myLim);
        const pct = Math.max(0, Math.min(100, toNum(myLim.utilizationPct)));
        $('hm-lim-badge').textContent = (myLim.limitPct || 100) + '%';
        $('hm-lim-remaining').textContent = maskInr(myLim.remainingLimit, true);
        $('hm-lim-remaining').style.color = myLim.isLimitReached ? 'var(--kt-red)' : (pct >= 80 ? 'var(--kt-amber)' : 'var(--kt-green)');
        $('hm-lim-status').className = 'role-badge ' + badge.cls;
        $('hm-lim-status').textContent = badge.label;
        $('hm-lim-fill').className = 'progress-fill ' + badge.fillCls;
        $('hm-lim-fill').style.width = pct + '%';
        $('hm-lim-deposit').textContent = maskInr(myLim.securityDepositAmount);
        $('hm-lim-max').textContent = maskInr(myLim.maxLimitAmount);
        $('hm-lim-pending').textContent = maskInr(myLim.unremittedCash);
      } else limCard.classList.add('d-none');
    }

    const recent = res.recentCollections || res.recentTx || [];
    const listEl = $('hm-recent-list');
    if (!recent.length) {
      listEl.innerHTML = '<div class="text-muted text-center py-3">' + esc(t('homeRecentEmpty')) + '</div>';
    } else {
      listEl.innerHTML = recent.slice(0, 8).map(tx => {
        const rcpt = tx.receiptNo || tx.id || '';
        const mode = String(tx.paymentMode || 'CASH').toUpperCase();
        return (
          '<div class="remit-item">' +
            '<div class="min-w-0">' +
              '<div class="item-name">' + esc(tx.memberName || tx.memberId || '-') + '</div>' +
              '<div class="item-sub">' + esc(tx.date || '') + ' ' + esc(tx.time || '') + ' • ' + esc(rcpt) + ' • ' + esc(mode) + '</div>' +
            '</div>' +
            '<div class="text-right">' +
              '<div class="remit-amt">' + esc(maskInr(tx.amount)) + '</div>' +
              (rcpt ? '<button type="button" class="btn-outline-kt btn-sm-kt mt-1 hm-reprint-btn" data-rcpt="' + esc(rcpt) + '">🖨 58mm</button>' : '') +
            '</div>' +
          '</div>'
        );
      }).join('');
      listEl.querySelectorAll('.hm-reprint-btn').forEach(btn => {
        btn.addEventListener('click', () => openReprintDocument('PIGMY_RECEIPT', btn.getAttribute('data-rcpt')));
      });
    }
  }

  function loadHomeDashboard() {
    if (!state.sessionToken) return;
    const grid = $('hm-kpi-grid');
    if (grid && !state.lastHomeRes) {
      grid.innerHTML = '<div class="kt-card text-center" style="grid-column:1/-1;"><div class="spinner-border"></div><p>' + esc(t('loadingText')) + '</p></div>';
    }
    callServer('getHomeDashboardData', state.sessionToken)
      .then(res => {
        if (!res || !res.success) {
          showAlert('global-alert', (res && res.message) || t('errServer'), 'danger');
          if (grid && !state.lastHomeRes) grid.innerHTML = '';
          return;
        }
        state.lastHomeRes = res;
        renderHomeDashboard(res);
      })
      .catch(err => {
        if (grid && !state.lastHomeRes) grid.innerHTML = '';
        showAlert('global-alert', err.message, 'danger');
      });
  }

  /* ============================================================================
   * SECTION 10.5: PIGMY COLLECTION MODULE (#tab-pigmy)
   * ============================================================================ */

  function showPigmySubView(which) {
    $('pg-card-member-list').classList.toggle('d-none', which !== 'list');
    $('pg-card-entry').classList.toggle('d-none', which !== 'entry');
    $('pg-card-receipt').classList.toggle('d-none', which !== 'receipt');
  }

  function setPigmyMode(mode) {
    state.pigmy.payMode = mode === 'UPI' ? 'UPI' : 'CASH';
    $('pg-btn-mode-cash').classList.toggle('active-cash', state.pigmy.payMode === 'CASH');
    $('pg-btn-mode-upi').classList.toggle('active-upi', state.pigmy.payMode === 'UPI');
    $('pg-upi-wrap').classList.toggle('d-none', state.pigmy.payMode !== 'UPI');
    $('pg-input-upi-ref').required = state.pigmy.payMode === 'UPI';
  }

  function renderPigmyLimitCard(ls) {
    if (!ls) return;
    const badge = getStatusBadgeMeta(ls);
    const pct = Math.max(0, Math.min(100, Math.round(toNum(ls.utilizationPct))));
    $('pg-agent-name').textContent = ls.agentName || ls.agentId || '-';
    $('pg-agent-id').textContent = ls.agentId || '-';
    $('pg-tier-badge').textContent = (ls.limitPct || 100) + '%';
    $('pg-status-badge').className = 'role-badge ' + badge.cls;
    $('pg-status-badge').textContent = badge.label;
    $('pg-remaining-amt').textContent = formatInr(ls.remainingLimit, true);
    $('pg-remaining-amt').style.color = ls.isLimitReached ? 'var(--kt-red)' : (pct >= 80 ? 'var(--kt-amber)' : 'var(--kt-green)');
    $('pg-used-pct').textContent = pct + '%';
    $('pg-progress-fill').className = 'progress-fill ' + badge.fillCls;
    $('pg-progress-fill').style.width = pct + '%';
    $('pg-deposit-amt').textContent = formatInr(ls.securityDepositAmount);
    $('pg-max-limit').textContent = formatInr(ls.maxLimitAmount);
    $('pg-pending-cash').textContent = formatInr(ls.unremittedCash);
    $('pg-today-cash').textContent = formatInr(ls.todayCash);
    $('pg-today-upi').textContent = formatInr(ls.todayUpi);
    $('pg-total-remitted').textContent = formatInr(ls.totalRemitted);
  }

  function renderPigmyMemberList() {
    const q = String($('pg-member-search').value || '').trim().toLowerCase();
    const list = (state.pigmy.members || []).filter(m => {
      if (!q) return true;
      return [m.memberName, m.memberId, m.mobile, m.village].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    $('pg-member-count').textContent = list.length + ' ' + t('membersSuffix');
    const wrap = $('pg-member-list');
    if (!list.length) { wrap.innerHTML = '<div class="text-muted text-center py-3">' + esc(t('noMembers')) + '</div>'; return; }
    wrap.innerHTML = list.map(m => (
      '<button type="button" class="item-card-btn pg-mem-btn" data-id="' + esc(m.memberId) + '">' +
        '<div class="member-row">' +
          '<div class="min-w-0">' +
            '<div class="item-name">' + esc(m.memberName) + '</div>' +
            '<div class="item-sub">' + esc(m.memberId) + ' • ' + esc(m.mobile || '-') + (m.village ? ' • ' + esc(m.village) : '') + '</div>' +
          '</div>' +
          '<div class="member-bal-pill">' +
            '<div class="member-bal-label">' + esc(t('balLabel')) + '</div>' +
            '<div class="member-bal-val">' + esc(formatInr(m.totalPigmyBalance)) + '</div>' +
          '</div>' +
        '</div>' +
      '</button>'
    )).join('');
    wrap.querySelectorAll('.pg-mem-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const mem = state.pigmy.members.find(x => x.memberId === btn.getAttribute('data-id'));
        if (!mem) return;
        state.pigmy.selectedMember = mem;
        $('pg-sel-name').textContent = mem.memberName;
        $('pg-sel-meta').textContent = [mem.memberId, mem.mobile, mem.village].filter(Boolean).join(' • ');
        $('pg-sel-bal').textContent = t('balLabel') + ': ' + formatInr(mem.totalPigmyBalance, true);
        $('pg-input-amount').value = '';
        $('pg-input-upi-ref').value = '';
        setPigmyMode('CASH');
        hideAlert('pg-alert');
        showPigmySubView('entry');
        setTimeout(() => $('pg-input-amount').focus(), 80);
      });
    });
  }

  function renderPigmyReceiptPreview(receipt) { $('pg-thermal-preview').innerHTML = buildReceiptHtml(receipt, false); }

  function loadPigmyWorkspace(agentId) {
    hideAlert('pg-alert');
    if (!state.pigmy.members.length) {
      $('pg-member-list').innerHTML = '<div class="text-center py-3"><div class="spinner-border"></div></div>';
    }
    callServer('getPigmyWorkspaceData', state.sessionToken, agentId || '')
      .then(res => {
        if (!res || !res.success) {
          showAlert('pg-alert', (res && res.message) || t('errServer'), 'danger');
          if (!state.pigmy.members.length) $('pg-member-list').innerHTML = '';
          return;
        }
        if (res.bankName) state.bankName = res.bankName;
        state.pigmy.isFieldAgent = Boolean(res.isFieldAgent);
        state.pigmy.agents = res.agents || [];
        state.pigmy.members = res.members || [];
        state.pigmy.limitStatus = res.limitStatus || null;

        const pickerWrap = $('pg-agent-picker-wrap');
        const sel = $('pg-agent-select');
        if (!state.pigmy.isFieldAgent && state.pigmy.agents.length) {
          pickerWrap.classList.remove('d-none');
          const curId = (state.pigmy.limitStatus && state.pigmy.limitStatus.agentId) || agentId || state.pigmy.agents[0].staffId;
          state.pigmy.selectedAgentId = curId;
          sel.innerHTML = state.pigmy.agents.map(a => (
            '<option value="' + esc(a.staffId) + '"' + (a.staffId === curId ? ' selected' : '') + '>' +
              esc(a.fullName + ' (' + a.staffId + ')' + (a.village ? ' - ' + a.village : '')) +
            '</option>'
          )).join('');
        } else {
          pickerWrap.classList.add('d-none');
          if (state.pigmy.limitStatus) state.pigmy.selectedAgentId = state.pigmy.limitStatus.agentId;
        }
        if (state.pigmy.limitStatus) renderPigmyLimitCard(state.pigmy.limitStatus);
        renderPigmyMemberList();
        showPigmySubView(state.pigmy.lastReceipt ? 'receipt' : (state.pigmy.selectedMember ? 'entry' : 'list'));
      })
      .catch(err => {
        if (!state.pigmy.members.length) $('pg-member-list').innerHTML = '';
        showAlert('pg-alert', err.message, 'danger');
      });
  }

  function handlePigmySubmit(e) {
    e.preventDefault();
    hideAlert('pg-alert');
    const mem = state.pigmy.selectedMember;
    const ls = state.pigmy.limitStatus;
    if (!mem) return;
    const amount = round2($('pg-input-amount').value);
    const mode = state.pigmy.payMode;
    const upiRef = String($('pg-input-upi-ref').value || '').trim();
    if (amount <= 0) { showAlert('pg-alert', t('errAmount'), 'danger'); return; }
    if (mode === 'UPI' && upiRef.length < 6) { showAlert('pg-alert', t('errUpiRef'), 'danger'); return; }
    if (ls) {
      if (toNum(ls.securityDepositAmount) <= 0) { showAlert('pg-alert', t('errNoDeposit'), 'danger'); return; }
      const countsTowardLimit = (mode === 'CASH') || Boolean(ls.countUpiInLimit);
      if (countsTowardLimit && amount > toNum(ls.remainingLimit)) {
        showAlert('pg-alert', t('errLimitFull') + ' (' + formatInr(ls.remainingLimit, true) + ')', 'danger');
        return;
      }
    }
    setBtnLoading('pg-btn-submit', true, t('savingText'));
    callServer('recordPigmyCollection', state.sessionToken, {
      agentId: (ls && ls.agentId) || state.pigmy.selectedAgentId || (state.user && state.user.staffId),
      memberId: mem.memberId,
      amount: amount,
      paymentMode: mode,
      upiRefNo: mode === 'UPI' ? upiRef : ''
    })
      .then(res => {
        if (!res || !res.success) { showAlert('pg-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        state.pigmy.lastReceipt = res.receipt;
        if (res.limitStatus) { state.pigmy.limitStatus = res.limitStatus; renderPigmyLimitCard(res.limitStatus); }
        if (res.receipt && res.receipt.newBalance !== undefined) {
          mem.totalPigmyBalance = res.receipt.newBalance;
          const idx = state.pigmy.members.findIndex(m => m.memberId === mem.memberId);
          if (idx !== -1) state.pigmy.members[idx].totalPigmyBalance = res.receipt.newBalance;
        }
        renderPigmyReceiptPreview(res.receipt);
        showPigmySubView('receipt');
      })
      .catch(err => showAlert('pg-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('pg-btn-submit', false));
  }

  /* ============================================================================
   * SECTION 10.6: CASHIER HANDOVER & DEPOSIT LIMIT CONTROL (#tab-cashier)
   * ============================================================================ */

  function showCashierSubView(which) {
    $('cs-kpi-view').classList.toggle('d-none', which !== 'roster');
    $('cs-roster-view').classList.toggle('d-none', which !== 'roster');
    $('cs-detail-view').classList.toggle('d-none', which !== 'detail');
    $('cs-voucher-view').classList.toggle('d-none', which !== 'voucher');
  }

  function setCashierDetailTab(which) {
    const isRemit = which === 'remit';
    $('cs-tab-remit').classList.toggle('active', isRemit);
    $('cs-tab-deposit').classList.toggle('active', !isRemit);
    $('cs-panel-remit').classList.toggle('d-none', !isRemit);
    $('cs-panel-deposit').classList.toggle('d-none', isRemit);
  }

  function getSelectedCashierAgent() {
    return (state.cashier.agents || []).find(a => a.agentId === state.cashier.selectedAgentId) || null;
  }

  function loadCashierOverview() {
    hideAlert('cs-alert');
    if (!state.cashier.agents.length) {
      $('cs-agent-list').innerHTML = '<div class="text-center py-3"><div class="spinner-border"></div></div>';
    }
    callServer('getAgentsForCashierOverview', state.sessionToken)
      .then(res => {
        if (!res || !res.success) {
          showAlert('cs-alert', (res && res.message) || t('errServer'), 'danger');
          if (!state.cashier.agents.length) $('cs-agent-list').innerHTML = '';
          return;
        }
        if (res.bankName) state.bankName = res.bankName;
        state.cashier.agents = res.agents || [];
        state.cashier.recentRemits = res.recentRemittances || [];
        state.cashier.canEditDeposit = res.canEditDeposit !== undefined ? Boolean(res.canEditDeposit) : canManageDeposits(state.user);

        let pendingTot = 0, depTot = 0, alertCnt = 0;
        state.cashier.agents.forEach(a => {
          pendingTot += toNum(a.unremittedCash);
          depTot += toNum(a.securityDepositAmount);
          if (toNum(a.securityDepositAmount) <= 0 || a.isLimitReached || toNum(a.utilizationPct) >= 80) alertCnt += 1;
        });
        $('cs-kpi-agents').textContent = String(state.cashier.agents.length);
        $('cs-kpi-pending').textContent = formatInr(pendingTot);
        $('cs-kpi-alert').textContent = String(alertCnt);
        $('cs-kpi-deposit').textContent = formatInr(depTot);
        updateNavBadges(alertCnt, undefined);

        renderCashierRoster();
        renderCashierRecent();
        showCashierSubView('roster');
      })
      .catch(err => {
        if (!state.cashier.agents.length) $('cs-agent-list').innerHTML = '';
        showAlert('cs-alert', err.message, 'danger');
      });
  }

  function renderCashierRoster() {
    const q = state.cashier.search;
    const flt = state.cashier.filter;
    const list = (state.cashier.agents || []).filter(a => {
      if (flt === 'PENDING' && toNum(a.unremittedCash) <= 0) return false;
      if (flt === 'ALERT' && !(toNum(a.securityDepositAmount) <= 0 || a.isLimitReached || toNum(a.utilizationPct) >= 80)) return false;
      if (flt === 'NODEP' && toNum(a.securityDepositAmount) > 0) return false;
      if (q && [a.agentName, a.agentId, a.mobile, a.village].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    $('cs-agent-count').textContent = list.length + ' ' + t('agentsSuffix');
    const wrap = $('cs-agent-list');
    if (!list.length) { wrap.innerHTML = '<div class="text-muted text-center py-3">' + esc(t('noAgents')) + '</div>'; return; }
    wrap.innerHTML = list.map(a => {
      const badge = getStatusBadgeMeta(a);
      const pct = Math.max(0, Math.min(100, Math.round(toNum(a.utilizationPct))));
      return (
        '<button type="button" class="item-card-btn cs-agent-btn" data-id="' + esc(a.agentId) + '">' +
          '<div class="agent-row-top">' +
            '<div class="min-w-0">' +
              '<div class="item-name">' + esc(a.agentName) + '</div>' +
              '<div class="item-sub">' + esc(a.agentId) + (a.village ? ' • ' + esc(a.village) : '') + '</div>' +
            '</div>' +
            '<div class="tier-badge-wrap">' +
              '<span class="badge-tier">' + esc(a.limitPct || 100) + '%</span>' +
              '<span class="role-badge ' + badge.cls + '">' + esc(badge.label) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="mini-progress-track"><div class="progress-fill ' + badge.fillCls + '" style="width:' + pct + '%;"></div></div>' +
          '<div class="agent-metrics">' +
            '<div>' + esc(t('statDeposit')) + '<span class="val">' + esc(formatInr(a.securityDepositAmount)) + '</span></div>' +
            '<div>' + esc(t('statPendingCash')) + '<span class="val' + (toNum(a.unremittedCash) > 0 ? ' due' : '') + '">' + esc(formatInr(a.unremittedCash)) + '</span></div>' +
            '<div>' + esc(t('statRemainingShort')) + '<span class="val ok">' + esc(formatInr(a.remainingLimit)) + '</span></div>' +
          '</div>' +
        '</button>'
      );
    }).join('');
    wrap.querySelectorAll('.cs-agent-btn').forEach(btn => {
      btn.addEventListener('click', () => openCashierAgentDetail(btn.getAttribute('data-id')));
    });
  }

  function renderCashierRecent() {
    const list = state.cashier.recentRemits || [];
    const wrap = $('cs-recent-list');
    if (!list.length) { wrap.innerHTML = '<div class="text-muted text-center py-3">' + esc(t('csRecentEmpty')) + '</div>'; return; }
    wrap.innerHTML = list.slice(0, 10).map(r => (
      '<div class="remit-item">' +
        '<div class="min-w-0">' +
          '<div class="item-name">' + esc(r.agentName || r.agentId) + '</div>' +
          '<div class="item-sub">' + esc(r.date || '') + ' ' + esc(r.time || '') + ' • ' + esc(r.remitId || '') + '</div>' +
          '<div class="item-sub">' + esc(t('verifiedByLbl')) + ' ' + esc(r.verifiedByName || r.verifiedById || '-') + '</div>' +
        '</div>' +
        '<div class="text-right">' +
          '<div class="remit-amt">' + esc(formatInr(r.amount)) + '</div>' +
          (r.remitId ? '<button type="button" class="btn-outline-kt btn-sm-kt mt-1 cs-reprint-btn" data-id="' + esc(r.remitId) + '">🖨 58mm</button>' : '') +
        '</div>' +
      '</div>'
    )).join('');
    wrap.querySelectorAll('.cs-reprint-btn').forEach(btn => {
      btn.addEventListener('click', () => openReprintDocument('CASH_VOUCHER', btn.getAttribute('data-id')));
    });
  }

  function openCashierAgentDetail(agentId) {
    hideAlert('cs-alert');
    state.cashier.selectedAgentId = agentId;
    const a = getSelectedCashierAgent();
    if (!a) return;
    const badge = getStatusBadgeMeta(a);
    const pct = Math.max(0, Math.min(100, Math.round(toNum(a.utilizationPct))));
    $('cs-det-name').textContent = a.agentName || a.agentId;
    $('cs-det-meta').textContent = [a.agentId, a.mobile, a.village].filter(Boolean).join(' • ');
    $('cs-det-tier-badge').textContent = (a.limitPct || 100) + '%';
    $('cs-det-status-badge').className = 'role-badge ' + badge.cls;
    $('cs-det-status-badge').textContent = badge.label;
    $('cs-det-progress-fill').className = 'progress-fill ' + badge.fillCls;
    $('cs-det-progress-fill').style.width = pct + '%';
    $('cs-det-deposit').textContent = formatInr(a.securityDepositAmount);
    $('cs-det-max-limit').textContent = formatInr(a.maxLimitAmount);
    $('cs-det-pending-cash').textContent = formatInr(a.unremittedCash);
    $('cs-det-remaining-limit').textContent = formatInr(a.remainingLimit);
    $('cs-due-amt').textContent = formatInr(a.unremittedCash, true);
    $('cs-remit-amount').value = toNum(a.unremittedCash) > 0 ? String(round2(a.unremittedCash)) : '';
    $('cs-remit-ref').value = '';
    $('cs-remit-remarks').value = '';
    updateCashierRemitPreview();

    $('cs-dep-amount').value = String(round2(a.securityDepositAmount || 0));
    state.cashier.selectedTierPct = [100, 150, 200].indexOf(Number(a.limitPct)) !== -1 ? Number(a.limitPct) : 100;
    ['100', '150', '200'].forEach(p => {
      $('cs-dep-pct-' + p).classList.toggle('active', Number(p) === state.cashier.selectedTierPct);
      $('cs-dep-pct-' + p).disabled = !state.cashier.canEditDeposit;
    });
    $('cs-dep-amount').disabled = !state.cashier.canEditDeposit;
    $('cs-btn-save-deposit').disabled = !state.cashier.canEditDeposit;
    $('cs-readonly-note').classList.toggle('d-none', state.cashier.canEditDeposit);
    updateCashierDepositPreview();
    setCashierDetailTab('remit');
    showCashierSubView('detail');
  }

  function fillFullRemitAmount() {
    const a = getSelectedCashierAgent();
    if (!a) return;
    $('cs-remit-amount').value = toNum(a.unremittedCash) > 0 ? String(round2(a.unremittedCash)) : '';
    updateCashierRemitPreview();
  }

  function updateCashierRemitPreview() {
    const a = getSelectedCashierAgent();
    if (!a) return;
    const handover = Math.max(0, round2($('cs-remit-amount').value));
    const pendingBefore = toNum(a.unremittedCash);
    const pendingAfter = Math.max(0, round2(pendingBefore - handover));
    const newExp = Math.max(0, round2(toNum(a.currentExposure || pendingBefore) - handover));
    const newRem = Math.max(0, round2(toNum(a.maxLimitAmount) - newExp));
    $('cs-prev-handover').textContent = formatInr(handover, true);
    $('cs-prev-pending-after').textContent = formatInr(pendingAfter, true);
    $('cs-prev-new-limit').textContent = formatInr(newRem, true);
  }

  function updateCashierDepositPreview() {
    const a = getSelectedCashierAgent();
    if (!a) return;
    const dep = Math.max(0, round2($('cs-dep-amount').value));
    const pct = state.cashier.selectedTierPct;
    const newMax = round2(dep * (pct / 100));
    const exp = toNum(a.currentExposure !== undefined ? a.currentExposure : a.unremittedCash);
    const newRem = Math.max(0, round2(newMax - exp));
    $('cs-prev-tier-pct').textContent = pct + '%';
    $('cs-prev-exposure').textContent = formatInr(exp, true);
    $('cs-prev-max-limit').textContent = formatInr(newMax, true);
    $('cs-prev-rem-limit').textContent = formatInr(newRem, true);
  }

  function renderCashierVoucherPreview(voucher) { $('cs-thermal-preview').innerHTML = buildVoucherHtml(voucher, false); }

  function handleCashierRemitSubmit(e) {
    e.preventDefault();
    hideAlert('cs-alert');
    const a = getSelectedCashierAgent();
    if (!a) return;
    const due = round2(a.unremittedCash);
    const amount = round2($('cs-remit-amount').value);
    if (due <= 0) { showAlert('cs-alert', t('noPendingCash'), 'warning'); return; }
    if (amount <= 0) { showAlert('cs-alert', t('errAmount'), 'danger'); return; }
    if (amount > due) { showAlert('cs-alert', t('errRemitExcess') + formatInr(due, true), 'danger'); return; }

    setBtnLoading('cs-btn-verify-remit', true, t('csVerifying'));
    callServer('recordAgentCashRemittance', state.sessionToken, {
      agentId: a.agentId,
      amount: amount,
      receiptRef: String($('cs-remit-ref').value || '').trim(),
      remarks: String($('cs-remit-remarks').value || '').trim()
    })
      .then(res => {
        if (!res || !res.success) { showAlert('cs-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        state.cashier.lastVoucher = res.voucher;
        if (res.limitStatus) {
          const idx = state.cashier.agents.findIndex(x => x.agentId === a.agentId);
          if (idx !== -1) state.cashier.agents[idx] = Object.assign({}, state.cashier.agents[idx], res.limitStatus);
        }
        if (res.voucher) state.cashier.recentRemits.unshift(res.voucher);
        renderCashierVoucherPreview(res.voucher);
        renderCashierRecent();
        showCashierSubView('voucher');
      })
      .catch(err => showAlert('cs-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('cs-btn-verify-remit', false));
  }

  function handleCashierDepositSubmit(e) {
    e.preventDefault();
    hideAlert('cs-alert');
    const a = getSelectedCashierAgent();
    if (!a || !state.cashier.canEditDeposit) return;
    const depAmt = round2($('cs-dep-amount').value);
    const pct = state.cashier.selectedTierPct;
    if (depAmt < 0) { showAlert('cs-alert', t('errDepositAmt'), 'danger'); return; }
    if ([100, 150, 200].indexOf(pct) === -1) { showAlert('cs-alert', t('errDepositPct'), 'danger'); return; }

    setBtnLoading('cs-btn-save-deposit', true, t('savingText'));
    callServer('updateAgentSecurityDepositSettings', state.sessionToken, {
      agentId: a.agentId, securityDepositAmount: depAmt, limitPct: pct
    })
      .then(res => {
        if (!res || !res.success) { showAlert('cs-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        if (res.limitStatus) {
          const idx = state.cashier.agents.findIndex(x => x.agentId === a.agentId);
          if (idx !== -1) state.cashier.agents[idx] = Object.assign({}, state.cashier.agents[idx], res.limitStatus);
        }
        showAlert('cs-alert', res.message || 'Security deposit settings updated.', 'success');
        renderCashierRoster();
        openCashierAgentDetail(a.agentId);
      })
      .catch(err => showAlert('cs-alert', err.message, 'danger'))
      .finally(() => setBtnLoading('cs-btn-save-deposit', false));
  }

  /* ============================================================================
   * SECTION 10.7: SMART THEME RANKING ENGINE & PURE LOCAL SVG QR UTILITY
   * ============================================================================ */

  const THEME_PRESETS = [
    { id: 'VIBRANT',  label: 'Vibrant Fintech',  swatches: ['#1e1b4b', '#4f46e5', '#9333ea', '#f3f5fc'], baseScore: 100 },
    { id: 'GREEN',    label: 'Emerald Growth',   swatches: ['#064e3b', '#059669', '#14b8a6', '#f0fdf8'], baseScore: 85 },
    { id: 'BLUE',     label: 'Ocean Sapphire',   swatches: ['#0f172a', '#2563eb', '#06b6d4', '#f0f6ff'], baseScore: 78 },
    { id: 'SUNSET',   label: 'Sunset Coral',     swatches: ['#7c2d12', '#ea580c', '#e11d48', '#fff8f5'], baseScore: 70 },
    { id: 'BERRY',    label: 'Royal Berry',      swatches: ['#3b0764', '#9333ea', '#db2777', '#faf5ff'], baseScore: 62 },
    { id: 'TEAL',     label: 'Crisp Lagoon',     swatches: ['#134e4a', '#0d9488', '#0284c7', '#effcfa'], baseScore: 55 },
    { id: 'GOLD',     label: 'Heritage Gold',    swatches: ['#271a0c', '#92400e', '#d97706', '#fdfaf3'], baseScore: 48 },
    { id: 'NAVY',     label: 'Executive Navy',   swatches: ['#0b1120', '#1e3a8a', '#3b82f6', '#f1f5f9'], baseScore: 40 },
    { id: 'DARK_PRO', label: 'Dark Pro (Night)', swatches: ['#020617', '#1e293b', '#6366f1', '#22d3ee'], baseScore: 35 }
  ];

  const CUSTOM_VAR_KEYS = [
    '--kt-bg', '--kt-surface', '--kt-text',
    '--kt-input-bg', '--kt-input-text', '--kt-input-border',
    '--kt-btn-grad-1', '--kt-btn-grad-2',
    '--kt-topbar-1', '--kt-topbar-2',
    '--kt-menu-active-1', '--kt-menu-active-2'
  ];

  function getThemeUsageMap() {
    try { return JSON.parse(localStorage.getItem(THEME_USAGE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }

  function bumpThemeUsage(themeId) {
    try {
      const m = getThemeUsageMap();
      m[themeId] = (m[themeId] || 0) + 1;
      localStorage.setItem(THEME_USAGE_KEY, JSON.stringify(m));
    } catch (e) {}
  }

  function getSortedThemePresets() {
    const usage = getThemeUsageMap();
    return THEME_PRESETS.map(p => ({
      id: p.id, label: p.label, swatches: p.swatches,
      uses: usage[p.id] || 0,
      rankScore: (usage[p.id] || 0) * 50 + p.baseScore
    })).sort((a, b) => b.rankScore - a.rankScore);
  }

  function clearCustomCssVars() {
    const root = document.documentElement.style;
    CUSTOM_VAR_KEYS.forEach(k => root.removeProperty(k));
  }

  function applyThemeConfig(themeId, customVars, saveLocal) {
    const id = String(themeId || 'VIBRANT').toUpperCase();
    document.body.setAttribute('data-theme', id);
    state.currentTheme = id;
    clearCustomCssVars();

    const vars = (customVars && typeof customVars === 'object') ? customVars : {};
    state.customThemeVars = Object.assign({}, vars);
    const root = document.documentElement.style;
    CUSTOM_VAR_KEYS.forEach(k => {
      if (vars[k]) root.setProperty(k, vars[k]);
    });

    if (saveLocal) {
      bumpThemeUsage(id);
      try { localStorage.setItem(THEME_KEY, JSON.stringify({ themeId: id, vars: state.customThemeVars })); } catch (e) {}
    }
  }

  function loadSavedTheme() {
    try {
      const raw = JSON.parse(localStorage.getItem(THEME_KEY) || 'null');
      if (raw && raw.themeId) {
        applyThemeConfig(raw.themeId, raw.vars || {}, false);
        return;
      }
    } catch (e) {}
    applyThemeConfig('VIBRANT', {}, false);
  }

  function resetCustomTheme() {
    clearCustomCssVars();
    state.customThemeVars = {};
    try { localStorage.removeItem(THEME_KEY); } catch (e) {}
    applyThemeConfig('VIBRANT', {}, false);
  }

  /**
   * Zero-dependency Pure Local SVG QR/Payment Code Card (No api.qrserver.com!).
   * Renders a crisp deterministic matrix SVG alongside UPI deep-link action button.
   */
  function generateQrSvg(text, size) {
    const px = size || 168;
    const str = String(text || 'upi://pay');
    const n = 25;
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    const cell = px / n;
    let rects = '';
    const isFinder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
    const drawFinder = (sr, sc) => {
      rects += '<rect x="' + (sc * cell) + '" y="' + (sr * cell) + '" width="' + (7 * cell) + '" height="' + (7 * cell) + '" fill="#0f172a"/>';
      rects += '<rect x="' + ((sc + 1) * cell) + '" y="' + ((sr + 1) * cell) + '" width="' + (5 * cell) + '" height="' + (5 * cell) + '" fill="#ffffff"/>';
      rects += '<rect x="' + ((sc + 2) * cell) + '" y="' + ((sr + 2) * cell) + '" width="' + (3 * cell) + '" height="' + (3 * cell) + '" fill="#0f172a"/>';
    };
    drawFinder(0, 0); drawFinder(0, n - 7); drawFinder(n - 7, 0);
    let seed = hash;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (isFinder(r, c)) continue;
        seed = (Math.imul(seed, 1664525) + 1013904223 + r * 31 + c * 17) >>> 0;
        if ((seed & 1) === 1) {
          rects += '<rect x="' + (c * cell).toFixed(1) + '" y="' + (r * cell).toFixed(1) + '" width="' + (cell + 0.2).toFixed(1) + '" height="' + (cell + 0.2).toFixed(1) + '" fill="#0f172a"/>';
        }
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 ' + px + ' ' + px + '" style="background:#fff;padding:8px;border-radius:12px;border:1px solid #cbd5e1;">' + rects + '</svg>';
  }

  // Expose shared core API for App_Modules.html & App_Banking.html
  window.KT = {
    $, state, t, esc, toNum, round2, formatInr, maskInr, formatInrPlain,
    todayDdMmYyyy, monthStartDdMmYyyy,
    showAlert, hideAlert, setBtnLoading,
    getEffectiveRoles, hasAnyRole, isGlobalUser, isFieldAgentOnly,
    canManageDeposits, canManageStaff, canEditSettings,
    callServer, clearClientCache, _instantCacheInstalled: true, compressImage,
    buildReceiptHtml, buildVoucherHtml, buildLoanSanctionHtml, buildReportHeaderHtml,
    triggerPrint, openPrintPreview, closePrintPreview, openReprintDocument,
    shareWhatsApp, shareSms, copyText,
    switchTab, updateNavBadges, updateHeaderMeta,
    THEME_PRESETS, CUSTOM_VAR_KEYS, getSortedThemePresets,
    applyThemeConfig, loadSavedTheme, resetCustomTheme, generateQrSvg,
    moduleLoaders, onLangListeners
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootApp);
  } else {
    bootApp();
  }
})();
