/**
 * ============================================================================
 * Kayakanatha Trust - Co-Op Bank Andolana
 * File 11 of 12: App_Modules.html (MEGA UPDATE v4.0 — Theme Studio + NPA + P&L)
 * Loaded after Language.html and App_Core.html
 *
 * SECTIONS INDEX:
 *   - SECTION 11.0 : Drive Photo Cache, Avatar & Smart Theme Studio Helpers
 *   - SECTION 11.1 : Staff / Vacancy / Multi-Role Coverage (#tab-staff)
 *   - SECTION 11.2 : Members Directory, Drive Photo, KYC & Signature (#tab-members)
 *   - SECTION 11.3 : Loans, Guarantors, EMI, Overdue/NPA & Close Loan (#tab-loans)
 *   - SECTION 11.4 : Reports, Statement, Email, Audit Logs & P&L/BS (#tab-reports)
 *   - SECTION 11.5 : Settings, Theme Studio, Local QR Renewal, EOD & Approvals
 * ============================================================================
 */

(function() {
  'use strict';

  const KT = window.KT;
  if (!KT) {
    console.error('App_Core.html must be loaded before App_Modules.html');
    return;
  }

  const {
    $, state, t, esc, toNum, round2, formatInr, formatInrPlain,
    todayDdMmYyyy, monthStartDdMmYyyy,
    showAlert, hideAlert, setBtnLoading,
    hasAnyRole, isGlobalUser, isFieldAgentOnly, canEditSettings,
    callServer, compressImage,
    buildReportHeaderHtml, triggerPrint, openReprintDocument,
    shareWhatsApp, shareSms, updateNavBadges, updateHeaderMeta,
    getSortedThemePresets, applyThemeConfig, resetCustomTheme, generateQrSvg
  } = KT;

  const ALL_ROLES = [
    'Super Admin', 'Director', 'Jilla Admin', 'Taluku Manager',
    'Cashier', 'Panchayath Pigmi Agent', 'Village Pigmi Agent'
  ];

  const LOAN_TYPES = [
    'Personal Loan', 'Small Business Loan', 'Agriculture Loan',
    'Emergency Loan', 'Pigmy Against Loan', 'FD Against Loan', 'Gold / Secured Loan'
  ];

  /* ============================================================================
   * SECTION 11.0: DRIVE PHOTO CACHE, AVATAR & SMART THEME HELPERS
   * ============================================================================ */

  window._KT_IMG_CACHE = window._KT_IMG_CACHE || {};
  const PLACEHOLDER_AVATAR = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#e2e8f0"/><circle cx="32" cy="24" r="12" fill="#94a3b8"/><path d="M12 56c0-11 9-18 20-18s20 7 20 18" fill="#94a3b8"/></svg>'
  );

  function avatarTag(fileId, sizePx) {
    const sz = sizePx || 36;
    const src = (fileId && window._KT_IMG_CACHE[fileId]) ? window._KT_IMG_CACHE[fileId] : PLACEHOLDER_AVATAR;
    return '<img src="' + src + '" data-kt-photo-id="' + esc(fileId || '') + '" alt="" ' +
      'style="width:' + sz + 'px;height:' + sz + 'px;border-radius:50%;object-fit:cover;border:1px solid #cbd5e1;background:#f1f5f9;flex-shrink:0;">';
  }

  function loadDrivePhotoIntoEl(imgEl, fileId, onLoaded) {
    if (!imgEl || !fileId) return;
    if (window._KT_IMG_CACHE[fileId]) {
      imgEl.src = window._KT_IMG_CACHE[fileId];
      if (onLoaded) onLoaded(window._KT_IMG_CACHE[fileId]);
      return;
    }
    if (!state.sessionToken) return;
    callServer('getDriveImageDataUrl', state.sessionToken, fileId)
      .then(res => {
        if (res && res.success && res.dataUrl) {
          window._KT_IMG_CACHE[fileId] = res.dataUrl;
          imgEl.src = res.dataUrl;
          if (onLoaded) onLoaded(res.dataUrl);
        }
      }).catch(() => {});
  }

  function hydratePhotos(containerEl) {
    const root = containerEl || document;
    root.querySelectorAll('img[data-kt-photo-id]').forEach(img => {
      const fid = img.getAttribute('data-kt-photo-id');
      if (fid) loadDrivePhotoIntoEl(img, fid);
    });
  }

  function populateDatalists(options) {
    const opts = options || {};
    const fill = (id, arr) => {
      const dl = $(id);
      if (!dl || !Array.isArray(arr)) return;
      const uniq = Array.from(new Set(arr.filter(Boolean).map(x => String(x).trim())));
      dl.innerHTML = uniq.map(v => '<option value="' + esc(v) + '"></option>').join('');
    };
    fill('dl-districts', opts.districts || []);
    fill('dl-taluks', opts.taluks || []);
    fill('dl-panchayaths', opts.panchayaths || []);
    fill('dl-villages', opts.villages || []);
  }

  function compressImageToDataUrl_(file, maxDim, quality, mimeOut) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read file.'));
      reader.onload = ev => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round(h * maxDim / w); w = maxDim; }
            else { w = Math.round(w * maxDim / h); h = maxDim; }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          canvas.getContext('2d').drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL(mimeOut || 'image/jpeg', quality || 0.86));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ============================================================================
   * SECTION 11.1: STAFF / VACANCY / MULTI-ROLE COVERAGE (#tab-staff)
   * ============================================================================ */

  const stState = { staff: [], vacancies: [], appointableRoles: [], filter: 'ALL', search: '', photoDataUrl: '' };

  function setStaffSubTab(which) {
    $('st-tab-list').classList.toggle('active', which === 'list');
    $('st-tab-form').classList.toggle('active', which === 'form');
    $('st-tab-vacancy').classList.toggle('active', which === 'vacancy');
    $('st-panel-list').classList.toggle('d-none', which !== 'list');
    $('st-panel-form').classList.toggle('d-none', which !== 'form');
    $('st-panel-vacancy').classList.toggle('d-none', which !== 'vacancy');
  }

  function applyStaffLocationLock() {
    const u = state.user || {};
    const lockBanner = $('st-lock-banner');
    ['st-district', 'st-taluk', 'st-loc-district', 'st-loc-taluk'].forEach(id => { if ($(id)) $(id).disabled = false; });
    lockBanner.classList.add('d-none');
    if (isGlobalUser(u)) return;
    if (hasAnyRole(u, ['Jilla Admin']) && u.district && String(u.district).toUpperCase() !== 'ALL') {
      $('st-district').value = u.district; $('st-district').disabled = true;
      $('st-loc-district').value = u.district; $('st-loc-district').disabled = true;
      lockBanner.textContent = t('stLockNote') + u.district + ' (District Locked)';
      lockBanner.classList.remove('d-none');
    } else if (hasAnyRole(u, ['Taluku Manager'])) {
      if (u.district && String(u.district).toUpperCase() !== 'ALL') {
        $('st-district').value = u.district; $('st-district').disabled = true;
        $('st-loc-district').value = u.district; $('st-loc-district').disabled = true;
      }
      if (u.taluk && String(u.taluk).toUpperCase() !== 'ALL') {
        $('st-taluk').value = u.taluk; $('st-taluk').disabled = true;
        $('st-loc-taluk').value = u.taluk; $('st-loc-taluk').disabled = true;
        lockBanner.textContent = t('stLockNote') + u.taluk + (u.district ? ', ' + u.district : '') + ' (Taluk Locked)';
        lockBanner.classList.remove('d-none');
      }
    }
  }

  function populateStaffRoleInputs(roles) {
    const list = (Array.isArray(roles) && roles.length) ? roles : ALL_ROLES;
    stState.appointableRoles = list;
    $('st-primary-role').innerHTML = list.map(r => '<option value="' + esc(r) + '">' + esc(r) + '</option>').join('');
    $('st-loc-role').innerHTML = list.map(r => '<option value="' + esc(r) + '">' + esc(r) + '</option>').join('');
    $('st-extra-roles-wrap').innerHTML = list.map(r => (
      '<label class="role-check-label"><input type="checkbox" class="st-extra-role-chk" value="' + esc(r) + '"><span>' + esc(r) + '</span></label>'
    )).join('');
  }

  function resetStaffPhotoPreview() {
    stState.photoDataUrl = '';
    $('st-photo-input').value = '';
    $('st-photo-preview').innerHTML = '👤';
    $('st-photo-status').textContent = t('phPhotoHint');
    $('st-btn-clear-photo').classList.add('d-none');
  }

  function openNewStaffForm() {
    hideAlert('st-alert'); $('st-form').reset(); $('st-staff-id').value = '';
    $('st-form-heading').textContent = t('stAddNew'); $('st-status').value = 'ACTIVE';
    $('st-dep-amt').value = '0'; $('st-limit-pct').value = '100';
    $('st-reset-pin-wrap').classList.add('d-none'); $('st-reset-pin-chk').checked = false;
    document.querySelectorAll('.st-extra-role-chk').forEach(c => { c.checked = false; });
    resetStaffPhotoPreview(); applyStaffLocationLock(); setStaffSubTab('form');
  }

  function openEditStaffForm(staff) {
    hideAlert('st-alert');
    $('st-staff-id').value = staff.staffId || '';
    $('st-form-heading').textContent = t('stEditTitle') + ' (' + (staff.staffId || '') + ')';
    $('st-full-name').value = staff.fullName || ''; $('st-mobile').value = staff.mobile || '';
    $('st-email').value = staff.email || ''; $('st-primary-role').value = staff.role || stState.appointableRoles[0] || '';
    $('st-status').value = staff.status || 'ACTIVE'; $('st-district').value = staff.district || '';
    $('st-taluk').value = staff.taluk || ''; $('st-panchayath').value = staff.panchayath || '';
    $('st-village').value = staff.village || ''; $('st-dep-amt').value = String(round2(staff.securityDepositAmount || 0));
    $('st-limit-pct').value = String([100, 150, 200].indexOf(Number(staff.limitPct)) !== -1 ? Number(staff.limitPct) : 100);
    const extra = Array.isArray(staff.additionalRoles) ? staff.additionalRoles : String(staff.additionalRoles || '').split(',').map(x => x.trim()).filter(Boolean);
    document.querySelectorAll('.st-extra-role-chk').forEach(chk => { chk.checked = extra.indexOf(chk.value) !== -1; });
    $('st-reset-pin-wrap').classList.remove('d-none'); $('st-reset-pin-chk').checked = false;
    resetStaffPhotoPreview();
    if (staff.photoFileId) {
      $('st-photo-preview').innerHTML = '<img id="st-existing-img" src="' + PLACEHOLDER_AVATAR + '" style="width:100%;height:100%;object-fit:cover;">';
      $('st-photo-status').textContent = 'Saved photo';
      loadDrivePhotoIntoEl($('st-existing-img'), staff.photoFileId);
    }
    applyStaffLocationLock(); setStaffSubTab('form');
  }

  function renderStaffList() {
    const q = stState.search, flt = stState.filter;
    const list = (stState.staff || []).filter(s => {
      const isActive = String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
      if (flt === 'ACTIVE' && !isActive) return false;
      if (flt === 'INACTIVE' && isActive) return false;
      if (flt === 'ALERT' && (!/agent|pigmi/i.test(String(s.role || '') + ' ' + String(s.additionalRoles || '')) || toNum(s.securityDepositAmount) > 0)) return false;
      if (q && [s.fullName, s.staffId, s.mobile, s.role, s.village, s.taluk, s.district].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    $('st-count').textContent = String(list.length);
    const tbody = $('st-list-tbody');
    if (!list.length) { tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>'; return; }
    tbody.innerHTML = list.map(s => {
      const isActive = String(s.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
      const extraStr = Array.isArray(s.additionalRoles) ? s.additionalRoles.join(', ') : String(s.additionalRoles || '').trim();
      const locStr = [s.village, s.taluk, s.district].filter(Boolean).join(', ') || '-';
      const pinBadge = s.pinSet ? '<span class="role-badge badge-status-ok">' + esc(t('stPinSet')) + '</span>' : '<span class="role-badge badge-status-warn">' + esc(t('stPinPending')) + '</span>';
      return '<tr>' +
        '<td><div style="display:flex;align-items:center;gap:8px;">' + avatarTag(s.photoFileId, 36) + '<div><strong>' + esc(s.fullName) + '</strong><div class="item-sub">' + esc(s.staffId) + '</div></div></div></td>' +
        '<td><span class="role-badge">' + esc(s.role) + '</span>' + (extraStr ? '<div class="item-sub mt-1">+ ' + esc(extraStr) + '</div>' : '') + '</td>' +
        '<td>' + esc(locStr) + '</td><td>' + esc(s.mobile || '-') + '</td>' +
        '<td>' + esc(formatInr(s.securityDepositAmount || 0)) + ' <span class="badge-tier">' + esc(s.limitPct || 100) + '%</span></td>' +
        '<td>' + pinBadge + '</td>' +
        '<td><span class="role-badge ' + (isActive ? 'badge-status-ok' : 'badge-inactive') + '">' + esc(s.status || 'ACTIVE') + '</span></td>' +
        '<td><div class="flex-wrap"><button type="button" class="btn-outline-kt btn-sm-kt st-edit-btn" data-id="' + esc(s.staffId) + '">' + esc(t('btnEdit')) + '</button>' +
        '<button type="button" class="btn-outline-kt btn-sm-kt st-pin-btn" data-id="' + esc(s.staffId) + '">' + esc(t('stBtnResetPin')) + '</button></div></td></tr>';
    }).join('');
    hydratePhotos(tbody);
    tbody.querySelectorAll('.st-edit-btn').forEach(btn => btn.addEventListener('click', () => {
      const s = stState.staff.find(x => x.staffId === btn.getAttribute('data-id')); if (s) openEditStaffForm(s);
    }));
    tbody.querySelectorAll('.st-pin-btn').forEach(btn => btn.addEventListener('click', () => {
      if (!window.confirm(t('stConfirmResetPin'))) return;
      setBtnLoading(btn, true, '...');
      callServer('resetStaffPin', state.sessionToken, btn.getAttribute('data-id'))
        .then(res => { showAlert('st-alert', (res && res.message) || 'Done', res && res.success ? 'success' : 'danger'); loadStaffModule(); })
        .catch(err => showAlert('st-alert', err.message, 'danger')).finally(() => setBtnLoading(btn, false));
    }));
  }

  function renderVacancies() {
    const list = stState.vacancies || [];
    let sanctionedTot = 0, filledTot = 0, vacantTot = 0;
    list.forEach(v => {
      sanctionedTot += toNum(v.sanctionedCount || v.sanctioned || 1);
      filledTot += toNum(v.filledCount || v.filled || 0);
      vacantTot += toNum(v.vacantCount !== undefined ? v.vacantCount : Math.max(0, toNum(v.sanctionedCount || 1) - toNum(v.filledCount || 0)));
    });
    $('st-vac-summary-grid').innerHTML =
      '<div class="kpi-box"><div class="kpi-label">' + esc(t('stVacSanctioned')) + '</div><div class="kpi-val">' + sanctionedTot + '</div></div>' +
      '<div class="kpi-box green-kpi"><div class="kpi-label">' + esc(t('stVacFilled')) + '</div><div class="kpi-val text-success">' + filledTot + '</div></div>' +
      '<div class="kpi-box alert-kpi"><div class="kpi-label">' + esc(t('stVacVacant')) + '</div><div class="kpi-val text-danger">' + vacantTot + '</div></div>';
    const wrap = $('st-vac-list');
    if (!list.length) { wrap.innerHTML = '<div class="text-muted text-center py-3" style="grid-column:1/-1;">' + esc(t('stNoVacancies')) + '</div>'; return; }
    wrap.innerHTML = list.map(v => {
      const vac = toNum(v.vacantCount !== undefined ? v.vacantCount : Math.max(0, toNum(v.sanctionedCount || 1) - toNum(v.filledCount || 0)));
      const isVacant = vac > 0;
      const locLabel = [v.village, v.panchayath, v.taluk, v.district].filter(Boolean).join(', ');
      return '<div class="vacancy-card' + (isVacant ? ' is-vacant' : '') + '">' +
        '<div class="flex-between mb-1"><div class="item-name">' + esc(v.targetRole || v.role || '-') + '</div>' +
        '<span class="role-badge ' + (isVacant ? 'badge-status-danger' : 'badge-status-ok') + '">' + esc(isVacant ? (vac + ' ' + t('stVacOpen')) : t('stVacFull')) + '</span></div>' +
        '<div class="item-sub mb-1">' + esc(locLabel || '-') + '</div>' +
        '<div class="item-sub">' + esc(t('stVacSanctioned')) + ': <strong>' + esc(v.sanctionedCount || 1) + '</strong> | ' + esc(t('stVacFilled')) + ': <strong>' + esc(v.filledCount || 0) + '</strong></div>' +
        (v.assignedNames ? '<div class="item-sub mt-1">' + esc(t('stAssignedTo')) + ' ' + esc(v.assignedNames) + '</div>' : '') +
        (isVacant ? '<div class="text-danger fw-bold mt-1" style="font-size:0.84rem;">⚠ ' + esc(t('stVacantBanner')) + '</div>' : '') + '</div>';
    }).join('');
  }

  function loadStaffModule() {
    hideAlert('st-alert');
    if (!stState.staff.length) $('st-list-tbody').innerHTML = '<tr><td colspan="8" class="text-center py-3"><div class="spinner-border"></div></td></tr>';
    Promise.all([callServer('getStaffDirectory', state.sessionToken), callServer('getLocationsAndVacancies', state.sessionToken)])
      .then(([staffRes, locRes]) => {
        if (staffRes && staffRes.success) {
          stState.staff = staffRes.staff || [];
          populateStaffRoleInputs(staffRes.appointableRoles || ALL_ROLES);
          if (staffRes.locationOptions) populateDatalists(staffRes.locationOptions);
          renderStaffList();
        } else showAlert('st-alert', (staffRes && staffRes.message) || t('errServer'), 'danger');
        if (locRes && locRes.success) {
          stState.vacancies = locRes.vacancies || locRes.locations || [];
          if (locRes.locationOptions) populateDatalists(locRes.locationOptions);
          renderVacancies();
        }
        applyStaffLocationLock();
      }).catch(err => showAlert('st-alert', err.message, 'danger'));
  }

  function handleStaffSubmit(e) {
    e.preventDefault(); hideAlert('st-alert');
    const mobile = String($('st-mobile').value || '').replace(/\D/g, '');
    if (mobile.length !== 10) { showAlert('st-alert', t('errMobile'), 'danger'); return; }
    const extraRoles = [];
    document.querySelectorAll('.st-extra-role-chk:checked').forEach(c => extraRoles.push(c.value));
    const payload = {
      staffId: String($('st-staff-id').value || '').trim(),
      fullName: String($('st-full-name').value || '').trim(),
      mobile: mobile, email: String($('st-email').value || '').trim(),
      role: $('st-primary-role').value, additionalRoles: extraRoles, status: $('st-status').value,
      district: String($('st-district').value || '').trim(), taluk: String($('st-taluk').value || '').trim(),
      panchayath: String($('st-panchayath').value || '').trim(), village: String($('st-village').value || '').trim(),
      securityDepositAmount: round2($('st-dep-amt').value), limitPct: parseInt($('st-limit-pct').value, 10) || 100,
      resetPin: Boolean($('st-reset-pin-chk').checked), photoDataUrl: stState.photoDataUrl || ''
    };
    setBtnLoading('st-btn-save', true, t('savingText'));
    callServer('saveStaffMember', state.sessionToken, payload)
      .then(res => {
        if (!res || !res.success) { showAlert('st-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        showAlert('st-alert', res.message || 'Staff saved successfully.', 'success');
        setStaffSubTab('list'); loadStaffModule();
      }).catch(err => showAlert('st-alert', err.message, 'danger')).finally(() => setBtnLoading('st-btn-save', false));
  }

  function handleLocationSave(e) {
    e.preventDefault(); hideAlert('st-alert');
    const payload = {
      district: String($('st-loc-district').value || '').trim(), taluk: String($('st-loc-taluk').value || '').trim(),
      panchayath: String($('st-loc-panchayath').value || '').trim(), village: String($('st-loc-village').value || '').trim(),
      targetRole: $('st-loc-role').value, sanctionedCount: parseInt($('st-loc-sanctioned').value, 10) || 1
    };
    setBtnLoading('st-btn-save-loc', true, t('savingText'));
    callServer('saveLocationUnit', state.sessionToken, payload)
      .then(res => {
        if (!res || !res.success) { showAlert('st-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        showAlert('st-alert', res.message || 'Location post saved.', 'success');
        $('st-loc-form').reset(); $('st-loc-sanctioned').value = '1'; applyStaffLocationLock(); loadStaffModule();
      }).catch(err => showAlert('st-alert', err.message, 'danger')).finally(() => setBtnLoading('st-btn-save-loc', false));
  }

  /* ============================================================================
   * SECTION 11.2: MEMBERS DIRECTORY, DRIVE PHOTO, KYC & SIGNATURE (#tab-members)
   * ============================================================================ */

  const mbState = { members: [], agents: [], search: '', photoDataUrl: '' };

  function ensureMemberKycControls_() {
    if ($('mb-kyc-box')) return;
    const saveBtn = $('mb-btn-save');
    if (!saveBtn || !saveBtn.parentNode) return;
    const box = document.createElement('div');
    box.id = 'mb-kyc-box';
    box.className = 'preview-box d-none';
    box.innerHTML =
      '<div class="fw-800 mb-2" style="color:var(--kt-navy);">Member KYC &amp; Signature (Drive Storage)</div>' +
      '<div class="grid-2" style="gap:8px;">' +
        '<div><label class="form-label-lg">' + esc(t('mbLblKycDoc')) + '</label>' +
          '<input type="file" id="mb-kyc-file" accept="image/*" style="display:none;">' +
          '<button type="button" id="mb-btn-up-kyc" class="btn-outline-kt btn-sm-kt">Upload KYC Doc</button> ' +
          '<span id="mb-kyc-status" class="item-sub">Not uploaded</span></div>' +
        '<div><label class="form-label-lg">' + esc(t('mbLblSignature')) + '</label>' +
          '<input type="file" id="mb-sig-file" accept="image/*" style="display:none;">' +
          '<button type="button" id="mb-btn-up-sig" class="btn-outline-kt btn-sm-kt">Upload Signature</button> ' +
          '<span id="mb-sig-status" class="item-sub">Not uploaded</span></div>' +
      '</div>';
    saveBtn.parentNode.insertBefore(box, saveBtn);

    const bindKyc = (btnId, inpId, docType, statusId) => {
      $(btnId).addEventListener('click', () => {
        if (!$('mb-member-id').value) { showAlert('mb-alert', 'Save member first before uploading KYC/Signature.', 'warning'); return; }
        $(inpId).click();
      });
      $(inpId).addEventListener('change', () => {
        const f = $(inpId).files && $(inpId).files[0];
        const mid = $('mb-member-id').value;
        if (!f || !mid) return;
        $(statusId).textContent = 'Uploading...';
        compressImageToDataUrl_(f, 1100, 0.84, 'image/jpeg')
          .then(dataUrl => callServer('uploadMemberKycAsset', state.sessionToken, mid, docType, dataUrl))
          .then(res => {
            if (!res || !res.success) { $(statusId).textContent = 'Failed'; showAlert('mb-alert', (res && res.message) || 'Upload failed', 'danger'); return; }
            $(statusId).textContent = 'Uploaded ✓';
            showAlert('mb-alert', res.message || 'Uploaded!', 'success');
          }).catch(err => { $(statusId).textContent = 'Failed'; showAlert('mb-alert', err.message, 'danger'); })
          .finally(() => { $(inpId).value = ''; });
      });
    };
    bindKyc('mb-btn-up-kyc', 'mb-kyc-file', 'KYC_DOC', 'mb-kyc-status');
    bindKyc('mb-btn-up-sig', 'mb-sig-file', 'SIGNATURE', 'mb-sig-status');
  }

  function setMemberSubTab(which) {
    $('mb-tab-list').classList.toggle('active', which === 'list');
    $('mb-tab-form').classList.toggle('active', which === 'form');
    $('mb-panel-list').classList.toggle('d-none', which !== 'list');
    $('mb-panel-form').classList.toggle('d-none', which !== 'form');
  }

  function resetMemberPhoto() {
    mbState.photoDataUrl = ''; $('mb-photo-input').value = '';
    $('mb-photo-preview').innerHTML = '🧑';
    $('mb-photo-status').textContent = t('phPhotoHint');
    $('mb-btn-clear-photo').classList.add('d-none');
  }

  function openNewMemberForm() {
    hideAlert('mb-alert'); ensureMemberKycControls_();
    $('mb-form').reset(); $('mb-member-id').value = '';
    $('mb-form-heading').textContent = t('mbAddNew');
    $('mb-status').value = 'ACTIVE'; $('mb-share-cap').value = '0';
    if ($('mb-kyc-box')) $('mb-kyc-box').classList.add('d-none');
    const u = state.user || {};
    if (u.district && String(u.district).toUpperCase() !== 'ALL') $('mb-district').value = u.district;
    if (u.taluk && String(u.taluk).toUpperCase() !== 'ALL') $('mb-taluk').value = u.taluk;
    if (u.panchayath) $('mb-panchayath').value = u.panchayath;
    if (u.village) $('mb-village').value = u.village;
    resetMemberPhoto(); setMemberSubTab('form');
  }

  function openEditMemberForm(m) {
    hideAlert('mb-alert'); ensureMemberKycControls_();
    $('mb-member-id').value = m.memberId || '';
    $('mb-form-heading').textContent = t('mbEditTitle') + ' (' + (m.memberId || '') + ')';
    $('mb-full-name').value = m.memberName || ''; $('mb-mobile').value = m.mobile || '';
    $('mb-email').value = m.email || ''; $('mb-address').value = m.address || '';
    $('mb-district').value = m.district || ''; $('mb-taluk').value = m.taluk || '';
    $('mb-panchayath').value = m.panchayath || ''; $('mb-village').value = m.village || '';
    $('mb-agent').value = m.assignedAgentId || ''; $('mb-share-cap').value = String(round2(m.shareCapital || 0));
    $('mb-status').value = m.status || 'ACTIVE'; $('mb-nominee-name').value = m.nomineeName || '';
    $('mb-nominee-rel').value = m.nomineeRelation || ''; $('mb-nominee-mob').value = m.nomineeMobile || '';
    if ($('mb-kyc-box')) {
      $('mb-kyc-box').classList.remove('d-none');
      $('mb-kyc-status').textContent = m.kycDocFileId ? 'Saved ✓' : 'Not uploaded';
      $('mb-sig-status').textContent = m.signatureFileId ? 'Saved ✓' : 'Not uploaded';
    }
    resetMemberPhoto();
    if (m.photoFileId) {
      $('mb-photo-preview').innerHTML = '<img id="mb-existing-img" src="' + PLACEHOLDER_AVATAR + '" style="width:100%;height:100%;object-fit:cover;">';
      $('mb-photo-status').textContent = 'Saved photo';
      loadDrivePhotoIntoEl($('mb-existing-img'), m.photoFileId);
    }
    setMemberSubTab('form');
  }

  function renderMembersList() {
    const q = mbState.search;
    const list = (mbState.members || []).filter(m => {
      if (!q) return true;
      return [m.memberName, m.memberId, m.mobile, m.village, m.taluk, m.assignedAgentName].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    $('mb-count').textContent = String(list.length);
    const tbody = $('mb-list-tbody');
    if (!list.length) { tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted py-3">' + esc(t('noMembers')) + '</td></tr>'; return; }
    tbody.innerHTML = list.map(m => {
      const isActive = String(m.status || 'ACTIVE').toUpperCase() === 'ACTIVE';
      return '<tr>' +
        '<td><div style="display:flex;align-items:center;gap:8px;">' + avatarTag(m.photoFileId, 36) + '<div><strong>' + esc(m.memberName) + '</strong><div class="item-sub">' + esc(m.memberId) + '</div></div></div></td>' +
        '<td>' + esc(m.mobile || '-') + '</td>' +
        '<td>' + esc(m.village || '-') + '<div class="item-sub">' + esc(m.taluk || '') + '</div></td>' +
        '<td>' + esc(m.assignedAgentName || m.assignedAgentId || '-') + '</td>' +
        '<td class="text-right fw-bold text-success">' + esc(formatInr(m.totalPigmyBalance, true)) + '</td>' +
        '<td class="text-right">' + esc(formatInr(m.shareCapital || 0)) + '</td>' +
        '<td><span class="role-badge ' + (isActive ? 'badge-status-ok' : 'badge-inactive') + '">' + esc(m.status || 'ACTIVE') + '</span></td>' +
        '<td><div class="flex-wrap"><button type="button" class="btn-outline-kt btn-sm-kt mb-edit-btn" data-id="' + esc(m.memberId) + '">' + esc(t('btnEdit')) + '</button>' +
        '<button type="button" class="btn-outline-kt btn-sm-kt mb-stmt-btn" data-id="' + esc(m.memberId) + '">📄 ' + esc(t('mbViewStmt')) + '</button></div></td></tr>';
    }).join('');
    hydratePhotos(tbody);
    tbody.querySelectorAll('.mb-edit-btn').forEach(btn => btn.addEventListener('click', () => {
      const m = mbState.members.find(x => x.memberId === btn.getAttribute('data-id')); if (m) openEditMemberForm(m);
    }));
    tbody.querySelectorAll('.mb-stmt-btn').forEach(btn => btn.addEventListener('click', () => {
      const memId = btn.getAttribute('data-id');
      KT.switchTab('reports');
      setTimeout(() => { setReportSubTab('stmt'); if ($('rp-stmt-member')) { $('rp-stmt-member').value = memId; loadMemberStatement(); } }, 250);
    }));
  }

  function populateMemberAgentDropdown() {
    $('mb-agent').innerHTML = ['<option value="">-- Select Agent --</option>'].concat(
      (mbState.agents || []).map(a => '<option value="' + esc(a.staffId) + '">' + esc(a.fullName + ' (' + a.staffId + ')' + (a.village ? ' - ' + a.village : '')) + '</option>')
    ).join('');
  }

  function loadMembersModule() {
    hideAlert('mb-alert');
    if (!mbState.members.length) $('mb-list-tbody').innerHTML = '<tr><td colspan="8" class="text-center py-3"><div class="spinner-border"></div></td></tr>';
    callServer('getMembersDirectory', state.sessionToken)
      .then(res => {
        if (!res || !res.success) { showAlert('mb-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        mbState.members = res.members || []; mbState.agents = res.agents || [];
        if (res.locationOptions) populateDatalists(res.locationOptions);
        populateMemberAgentDropdown(); renderMembersList();
      }).catch(err => showAlert('mb-alert', err.message, 'danger'));
  }

  function handleMemberSubmit(e) {
    e.preventDefault(); hideAlert('mb-alert');
    const name = String($('mb-full-name').value || '').trim();
    const mobile = String($('mb-mobile').value || '').replace(/\D/g, '');
    const nomMob = String($('mb-nominee-mob').value || '').replace(/\D/g, '');
    if (name.length < 2) { showAlert('mb-alert', t('mbErrName'), 'danger'); return; }
    if (mobile.length !== 10) { showAlert('mb-alert', t('mbErrMobile'), 'danger'); return; }
    if (nomMob && nomMob.length !== 10) { showAlert('mb-alert', t('mbErrNomMob'), 'danger'); return; }
    const payload = {
      memberId: String($('mb-member-id').value || '').trim(), memberName: name, mobile: mobile,
      email: String($('mb-email').value || '').trim(), address: String($('mb-address').value || '').trim(),
      district: String($('mb-district').value || '').trim(), taluk: String($('mb-taluk').value || '').trim(),
      panchayath: String($('mb-panchayath').value || '').trim(), village: String($('mb-village').value || '').trim(),
      assignedAgentId: $('mb-agent').value, shareCapital: round2($('mb-share-cap').value), status: $('mb-status').value,
      nomineeName: String($('mb-nominee-name').value || '').trim(), nomineeRelation: String($('mb-nominee-rel').value || '').trim(),
      nomineeMobile: nomMob, photoDataUrl: mbState.photoDataUrl || ''
    };
    setBtnLoading('mb-btn-save', true, t('savingText'));
    callServer('saveMemberRecord', state.sessionToken, payload)
      .then(res => {
        if (!res || !res.success) { showAlert('mb-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        showAlert('mb-alert', res.message || 'Member saved successfully.', 'success');
        setMemberSubTab('list'); loadMembersModule();
      }).catch(err => showAlert('mb-alert', err.message, 'danger')).finally(() => setBtnLoading('mb-btn-save', false));
  }

  /* ============================================================================
   * SECTION 11.3: LOANS, GUARANTORS, EMI, OVERDUE/NPA & CLOSE LOAN (#tab-loans)
   * ============================================================================ */

  const lnState = { loans: [], members: [], filter: 'ALL', search: '', defaultRate: 12, activeModalLoan: null };

  function ensureLoanOverduePanel_() {
    if ($('ln-overdue-panel')) return;
    const host = $('tab-loans');
    if (!host) return;
    const card = document.createElement('div');
    card.id = 'ln-overdue-panel';
    card.className = 'kt-card mt-3';
    card.innerHTML =
      '<div class="flex-between mb-2">' +
        '<div><h3 class="m-0">Overdue / NPA Loan Tracker</h3><div class="item-sub">SMA-1 (1 mo) • SMA-2 (2 mo) • NPA (3+ mo)</div></div>' +
        '<button type="button" id="ln-btn-load-overdue" class="btn-outline-kt btn-sm-kt">Load Overdue List</button>' +
      '</div>' +
      '<div class="table-wrap"><table class="kt-table"><thead><tr><th>Loan / Member</th><th class="text-right">Balance</th><th>Category</th><th>Action</th></tr></thead>' +
      '<tbody id="ln-overdue-tbody"><tr><td colspan="4" class="text-center text-muted py-2">Click Load Overdue List</td></tr></tbody></table></div>';
    host.appendChild(card);

    $('ln-btn-load-overdue').addEventListener('click', () => {
      const tb = $('ln-overdue-tbody');
      tb.innerHTML = '<tr><td colspan="4" class="text-center py-2">Loading...</td></tr>';
      callServer('getLoanOverdueList', state.sessionToken).then(res => {
        if (!res || !res.success) { tb.innerHTML = '<tr><td colspan="4" class="text-center text-danger py-2">' + esc((res && res.message) || 'Error') + '</td></tr>'; return; }
        const rows = res.overdueLoans || res.list || [];
        if (!rows.length) { tb.innerHTML = '<tr><td colspan="4" class="text-center text-success py-2">All active loans are regular! ✓</td></tr>'; return; }
        tb.innerHTML = rows.map(r => {
          const cat = String(r.category || r.npaStatus || 'SMA_1');
          const bCls = cat === 'NPA' ? 'badge-status-danger' : (cat === 'SMA_2' ? 'badge-status-warn' : 'badge-status-purple');
          return '<tr><td><strong>' + esc(r.memberName || r.memberId) + '</strong><div class="item-sub">' + esc(r.loanId) + ' • ' + esc(r.mobile || '') + '</div></td>' +
            '<td class="text-right fw-bold">' + esc(formatInr(r.outstandingBalance || r.remainingBalance || 0, true)) + '</td>' +
            '<td><span class="role-badge ' + bCls + '">' + esc(cat) + '</span></td>' +
            '<td><div class="flex-wrap">' + (r.waUrl ? '<a href="' + esc(r.waUrl) + '" target="_blank" class="btn-whatsapp btn-sm-kt" style="text-decoration:none;">WhatsApp</a>' : '') +
            '<button type="button" class="btn-outline-kt btn-sm-kt ln-close-btn" data-id="' + esc(r.loanId) + '">Close Loan</button></div></td></tr>';
        }).join('');
        tb.querySelectorAll('.ln-close-btn').forEach(btn => btn.addEventListener('click', () => {
          const lid = btn.getAttribute('data-id');
          if (!window.confirm('Close loan ' + lid + ' and release guarantors/FD liens?')) return;
          callServer('closeLoanAccount', state.sessionToken, lid, 'Closed from NPA tracker').then(r => {
            showAlert('ln-alert', (r && r.message) || 'Done', r && r.success ? 'success' : 'danger');
            loadLoansModule();
            $('ln-btn-load-overdue').click();
          });
        }));
      }).catch(err => { tb.innerHTML = '<tr><td colspan="4" class="text-center text-danger py-2">' + esc(err.message) + '</td></tr>'; });
    });
  }

  function setLoanSubTab(which) {
    $('ln-tab-queue').classList.toggle('active', which === 'queue');
    $('ln-tab-apply').classList.toggle('active', which === 'apply');
    $('ln-panel-queue').classList.toggle('d-none', which !== 'queue');
    $('ln-panel-apply').classList.toggle('d-none', which !== 'apply');
  }

  function calcEmiLocal(principal, annualRate, months) {
    const P = Math.max(0, toNum(principal)), n = Math.max(1, Math.floor(toNum(months))), r = Math.max(0, toNum(annualRate)) / 1200;
    if (P <= 0) return { emi: 0, totalInterest: 0, totalPayable: 0 };
    const emi = r === 0 ? (P / n) : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayable = emi * n;
    return { emi: round2(emi), totalPayable: round2(totalPayable), totalInterest: round2(totalPayable - P) };
  }

  function updateLoanEmiPreview() {
    const amt = toNum($('ln-req-amt').value), rate = toNum($('ln-rate').value), tenure = toNum($('ln-tenure').value) || 12;
    const calc = calcEmiLocal(amt, rate, tenure);
    $('ln-emi-val').textContent = formatInr(calc.emi, true);
    $('ln-int-val').textContent = formatInr(calc.totalInterest, true);
    $('ln-tot-val').textContent = formatInr(calc.totalPayable, true);
    $('ln-g2').required = amt > 25000;
    $('ln-g2-req-hint').style.color = amt > 25000 ? 'var(--kt-red)' : 'var(--kt-text-light)';
  }

  function populateLoanDropdowns() {
    if ($('ln-type') && !$('ln-type').options.length) {
      $('ln-type').innerHTML = LOAN_TYPES.map(x => '<option value="' + esc(x) + '">' + esc(x) + '</option>').join('');
    }
    const opts = ['<option value="">-- Select Member --</option>'].concat(
      (lnState.members || []).map(m => '<option value="' + esc(m.memberId) + '">' + esc(m.memberName + ' (' + m.memberId + ')' + (m.village ? ' - ' + m.village : '')) + '</option>')
    ).join('');
    $('ln-applicant').innerHTML = opts; $('ln-g1').innerHTML = opts; $('ln-g2').innerHTML = opts;
  }

  function renderLoanChainHtml(loan) {
    const status = String(loan.status || 'PENDING').toUpperCase(), stage = String(loan.stage || '');
    const steps = [
      { key: 'PENDING_TALUK', label: t('lnStageTaluk'), done: Boolean(loan.talukApprovedBy) },
      { key: 'PENDING_JILLA', label: t('lnStageJilla'), done: Boolean(loan.jillaApprovedBy) },
      { key: 'PENDING_SUPER', label: t('lnStageSuper'), done: Boolean(loan.superApprovedBy) }
    ];
    return '<div class="loan-chain">' + steps.map(st => {
      let cls = '';
      if (status === 'REJECTED' && stage === st.key) cls = 'rejected';
      else if (st.done || status === 'APPROVED' || status === 'CLOSED') cls = 'done';
      else if (status === 'PENDING' && stage === st.key) cls = 'active';
      return '<div class="chain-step ' + cls + '">' + esc(st.label) + '</div>';
    }).join('') + '</div>';
  }

  function renderLoansQueue() {
    let pendingCnt = 0, actionCnt = 0, approvedSum = 0;
    (lnState.loans || []).forEach(l => {
      const st = String(l.status || '').toUpperCase();
      if (st === 'PENDING') pendingCnt += 1;
      if (l.canAct) actionCnt += 1;
      if (st === 'APPROVED') approvedSum += toNum(l.amountApproved || l.amountRequested);
    });
    $('ln-kpi-total').textContent = String((lnState.loans || []).length);
    $('ln-kpi-pending').textContent = String(pendingCnt);
    $('ln-kpi-action').textContent = String(actionCnt);
    $('ln-kpi-approved').textContent = formatInr(approvedSum);
    updateNavBadges(undefined, actionCnt);

    const flt = lnState.filter, q = lnState.search;
    const list = (lnState.loans || []).filter(l => {
      const st = String(l.status || '').toUpperCase();
      if (flt === 'ACTION' && !l.canAct) return false;
      if (flt === 'PENDING' && st !== 'PENDING') return false;
      if (flt === 'APPROVED' && st !== 'APPROVED') return false;
      if (flt === 'REJECTED' && st !== 'REJECTED') return false;
      if (q && [l.loanId, l.memberName, l.memberId, l.loanType, l.village, l.guarantor1Name, l.guarantor2Name].join(' ').toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
    const wrap = $('ln-queue-list');
    if (!list.length) { wrap.innerHTML = '<div class="text-muted text-center py-3" style="grid-column:1/-1;">' + esc(t('lnNoLoans')) + '</div>'; return; }
    wrap.innerHTML = list.map(l => {
      const st = String(l.status || 'PENDING').toUpperCase();
      const badgeCls = st === 'APPROVED' ? 'badge-status-ok' : (st === 'REJECTED' ? 'badge-status-danger' : (st === 'CLOSED' ? 'badge-inactive' : 'badge-status-warn'));
      return '<div class="loan-card">' +
        '<div class="flex-between"><div><div class="item-name">' + esc(l.memberName || l.memberId) + '</div><div class="item-sub">' + esc(l.loanId) + ' • ' + esc(l.loanType) + (l.village ? ' • ' + esc(l.village) : '') + '</div></div><span class="role-badge ' + badgeCls + '">' + esc(st) + '</span></div>' +
        '<div class="grid-3 mt-1">' +
          '<div class="stat-mini"><div class="stat-mini-label">Amount</div><div class="stat-mini-val">' + esc(formatInr(l.amountApproved || l.amountRequested)) + '</div></div>' +
          '<div class="stat-mini"><div class="stat-mini-label">Rate / Tenure</div><div class="stat-mini-val">' + esc(l.interestRatePct) + '% / ' + esc(l.tenureMonths) + 'm</div></div>' +
          '<div class="stat-mini"><div class="stat-mini-label">EMI</div><div class="stat-mini-val text-primary">' + esc(formatInr(l.emi || calcEmiLocal(l.amountApproved || l.amountRequested, l.interestRatePct, l.tenureMonths).emi)) + '</div></div>' +
        '</div>' +
        '<div class="item-sub">G1: <strong>' + esc(l.guarantor1Name || l.guarantor1Id || '-') + '</strong>' + (l.guarantor2Id ? ' | G2: <strong>' + esc(l.guarantor2Name || l.guarantor2Id) + '</strong>' : '') + '</div>' +
        (l.rejectionReason ? '<div class="text-danger fw-bold" style="font-size:0.86rem;">Reason: ' + esc(l.rejectionReason) + '</div>' : '') +
        renderLoanChainHtml(l) +
        '<div class="flex-wrap mt-2">' +
          (l.canAct ? '<button type="button" class="btn-kt-success btn-sm-kt ln-act-btn" data-id="' + esc(l.loanId) + '">✓ ' + esc(t('lnBtnApprove')) + ' / ' + esc(t('lnBtnReject')) + '</button>' : '') +
          '<button type="button" class="btn-outline-kt btn-sm-kt ln-print-btn" data-id="' + esc(l.loanId) + '">🖨 ' + esc(t('lnBtnPrintSanction')) + '</button>' +
        '</div></div>';
    }).join('');
    wrap.querySelectorAll('.ln-act-btn').forEach(btn => btn.addEventListener('click', () => {
      const l = lnState.loans.find(x => x.loanId === btn.getAttribute('data-id')); if (l) openLoanActionModal(l);
    }));
    wrap.querySelectorAll('.ln-print-btn').forEach(btn => btn.addEventListener('click', () => openReprintDocument('LOAN_SANCTION', btn.getAttribute('data-id'))));
  }

  function openLoanActionModal(loan) {
    lnState.activeModalLoan = loan; hideAlert('ml-alert');
    $('ml-summary').innerHTML =
      '<div class="preview-row"><span>Loan ID</span><strong>' + esc(loan.loanId) + '</strong></div>' +
      '<div class="preview-row"><span>Member</span><strong>' + esc(loan.memberName + ' (' + loan.memberId + ')') + '</strong></div>' +
      '<div class="preview-row"><span>Requested</span><strong>' + esc(formatInr(loan.amountRequested, true)) + '</strong></div>' +
      '<div class="preview-row"><span>Stage</span><strong>' + esc(loan.stageLabel || loan.stage) + '</strong></div>';
    $('ml-approved-amt').value = String(round2(loan.amountApproved || loan.amountRequested));
    $('ml-rate').value = String(toNum(loan.interestRatePct || lnState.defaultRate));
    $('ml-tenure').value = String(toNum(loan.tenureMonths || 12));
    $('ml-reject-reason').value = '';
    $('modal-loan-action').classList.remove('d-none');
  }

  function closeLoanActionModal() { lnState.activeModalLoan = null; $('modal-loan-action').classList.add('d-none'); }

  function processLoanDecision(decision) {
    const loan = lnState.activeModalLoan; if (!loan) return;
    hideAlert('ml-alert');
    const reason = String($('ml-reject-reason').value || '').trim();
    if (decision === 'REJECT' && reason.length < 5) { showAlert('ml-alert', t('lnErrRejectReason'), 'danger'); return; }
    const btnId = decision === 'APPROVE' ? 'ml-btn-approve' : 'ml-btn-reject';
    setBtnLoading(btnId, true, t('savingText'));
    callServer('processLoanApprovalStep', state.sessionToken, {
      loanId: loan.loanId, decision: decision, approvedAmount: round2($('ml-approved-amt').value),
      interestRatePct: toNum($('ml-rate').value), tenureMonths: parseInt($('ml-tenure').value, 10) || 12, rejectionReason: reason
    }).then(res => {
      if (!res || !res.success) { showAlert('ml-alert', (res && res.message) || t('errServer'), 'danger'); return; }
      closeLoanActionModal(); showAlert('ln-alert', res.message || 'Loan updated.', 'success'); loadLoansModule();
    }).catch(err => showAlert('ml-alert', err.message, 'danger')).finally(() => setBtnLoading(btnId, false));
  }

  function loadLoansModule() {
    hideAlert('ln-alert'); ensureLoanOverduePanel_();
    if (!lnState.loans.length) $('ln-queue-list').innerHTML = '<div class="text-center py-3" style="grid-column:1/-1;"><div class="spinner-border"></div></div>';
    callServer('getLoansWorkspaceData', state.sessionToken)
      .then(res => {
        if (!res || !res.success) { showAlert('ln-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        lnState.loans = res.loans || []; lnState.members = res.members || [];
        lnState.defaultRate = toNum(res.defaultInterestRatePct || 12);
        $('ln-rate').value = String(lnState.defaultRate);
        populateLoanDropdowns(); updateLoanEmiPreview(); renderLoansQueue();
      }).catch(err => showAlert('ln-alert', err.message, 'danger'));
  }

  function handleLoanApply(e) {
    e.preventDefault(); hideAlert('ln-alert');
    const memberId = $('ln-applicant').value, reqAmt = round2($('ln-req-amt').value);
    const rate = toNum($('ln-rate').value), tenure = parseInt($('ln-tenure').value, 10) || 12;
    const purpose = String($('ln-purpose').value || '').trim(), g1 = $('ln-g1').value, g2 = $('ln-g2').value;
    if (!memberId) { showAlert('ln-alert', t('lnErrMember'), 'danger'); return; }
    if (reqAmt < 1000) { showAlert('ln-alert', t('lnErrAmt'), 'danger'); return; }
    if (!purpose) { showAlert('ln-alert', t('lnErrPurpose'), 'danger'); return; }
    if (!g1) { showAlert('ln-alert', t('lnErrG1'), 'danger'); return; }
    if (reqAmt > 25000 && !g2) { showAlert('ln-alert', t('lnErrG2'), 'danger'); return; }
    if (memberId === g1 || (g2 && (memberId === g2 || g1 === g2))) { showAlert('ln-alert', t('lnErrSameG'), 'danger'); return; }
    setBtnLoading('ln-btn-apply', true, t('savingText'));
    callServer('submitLoanApplication', state.sessionToken, {
      memberId: memberId, loanType: $('ln-type').value, amountRequested: reqAmt,
      interestRatePct: rate, tenureMonths: tenure, purpose: purpose, guarantor1Id: g1, guarantor2Id: g2
    }).then(res => {
      if (!res || !res.success) { showAlert('ln-alert', (res && res.message) || t('errServer'), 'danger'); return; }
      showAlert('ln-alert', res.message || 'Loan application submitted.', 'success');
      $('ln-form-apply').reset(); $('ln-rate').value = String(lnState.defaultRate); $('ln-tenure').value = '12';
      updateLoanEmiPreview(); setLoanSubTab('queue'); loadLoansModule();
    }).catch(err => showAlert('ln-alert', err.message, 'danger')).finally(() => setBtnLoading('ln-btn-apply', false));
  }

  /* ============================================================================
   * SECTION 11.4: REPORTS, STATEMENT, EMAIL, AUDIT & P&L/BS (#tab-reports)
   * ============================================================================ */

  const rpState = { subTab: 'coll', meta: null, summary: null, collections: [], dailySummary: [], agentSummary: [], remittances: [], lastStmt: null, filtersReady: false };

  function ensureAuditPnlCard_() {
    if ($('rp-pnl-card')) return;
    const host = $('tab-reports');
    if (!host) return;
    const card = document.createElement('div');
    card.id = 'rp-pnl-card';
    card.className = 'kt-card mt-3';
    card.innerHTML =
      '<div class="flex-between mb-2">' +
        '<div><h3 class="m-0">Co-Op Audit Report (P&amp;L &amp; Balance Sheet)</h3><div class="item-sub">Income &amp; Expenditure + Live Balance Sheet Snapshot</div></div>' +
        '<div class="flex-wrap">' +
          '<input id="rp-pnl-from" class="input-touch" style="max-width:130px;" placeholder="DD/MM/YYYY" value="' + esc(monthStartDdMmYyyy()) + '">' +
          '<input id="rp-pnl-to" class="input-touch" style="max-width:130px;" placeholder="DD/MM/YYYY" value="' + esc(todayDdMmYyyy()) + '">' +
          '<button type="button" id="rp-btn-load-pnl" class="btn-kt-primary btn-sm-kt">Generate Audit</button>' +
        '</div>' +
      '</div>' +
      '<div id="rp-pnl-result" class="text-muted">Click Generate Audit to view P&amp;L and Balance Sheet.</div>';
    host.appendChild(card);

    $('rp-btn-load-pnl').addEventListener('click', () => {
      const box = $('rp-pnl-result');
      box.innerHTML = '<div class="text-center py-2"><div class="spinner-border"></div></div>';
      callServer('getFinancialAuditReport', state.sessionToken, $('rp-pnl-from').value.trim(), $('rp-pnl-to').value.trim())
        .then(res => {
          if (!res || !res.success) { box.innerHTML = '<div class="text-danger">' + esc((res && res.message) || 'Error') + '</div>'; return; }
          const pnl = res.pnl || {}, bs = res.balanceSheet || {};
          box.innerHTML =
            '<div class="grid-2" style="gap:12px;">' +
              '<div class="preview-box"><div class="fw-800 mb-2">Income &amp; Expenditure (P&amp;L)</div>' +
                '<div class="preview-row"><span>Total Income</span><strong class="text-success">' + esc(formatInr(pnl.totalIncome || 0, true)) + '</strong></div>' +
                '<div class="preview-row"><span>Total Expenditure</span><strong class="text-danger">' + esc(formatInr(pnl.totalExpenditure || 0, true)) + '</strong></div>' +
                '<div class="preview-row big"><span>Net Profit / Loss</span><strong>' + esc(formatInr(pnl.netProfit || 0, true)) + '</strong></div>' +
              '</div>' +
              '<div class="preview-box"><div class="fw-800 mb-2">Balance Sheet Snapshot</div>' +
                '<div class="preview-row"><span>Total Assets (Loans + Cash)</span><strong>' + esc(formatInr(bs.totalAssets || 0, true)) + '</strong></div>' +
                '<div class="preview-row"><span>Total Liabilities (Deposits + Shares)</span><strong>' + esc(formatInr(bs.totalLiabilities || 0, true)) + '</strong></div>' +
                '<div class="preview-row"><span>FD Liability</span><strong>' + esc(formatInr(bs.fdTotal || 0, true)) + '</strong></div>' +
              '</div>' +
            '</div>';
        }).catch(err => { box.innerHTML = '<div class="text-danger">' + esc(err.message) + '</div>'; });
    });
  }

  function setReportSubTab(which) {
    rpState.subTab = which;
    document.querySelectorAll('[data-rp]').forEach(btn => btn.classList.toggle('active', btn.getAttribute('data-rp') === which));
    const isMainRpt = ['coll', 'daily', 'agent', 'remit'].indexOf(which) !== -1;
    $('rp-filter-card').classList.toggle('d-none', !isMainRpt);
    $('rp-kpi-bar').classList.toggle('d-none', !isMainRpt);
    ['coll', 'daily', 'agent', 'remit', 'stmt', 'audit'].forEach(p => $('rp-panel-' + p).classList.toggle('d-none', p !== which));
    if (which === 'audit') loadAuditLogs();
  }

  function loadReportsDashboard() {
    hideAlert('rp-alert'); ensureAuditPnlCard_();
    const filters = {
      fromDate: String($('rp-from-date').value || '').trim(), toDate: String($('rp-to-date').value || '').trim(),
      paymentMode: $('rp-pay-mode').value || 'ALL', agentId: $('rp-agent-filter').value || 'ALL',
      village: $('rp-village-filter').value || 'ALL', search: String($('rp-search').value || '').trim()
    };
    callServer('getReportsDashboardData', state.sessionToken, filters)
      .then(res => {
        if (!res || !res.success) { showAlert('rp-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        rpState.meta = res.meta || {}; rpState.summary = res.summary || {};
        rpState.collections = res.collections || []; rpState.dailySummary = res.dailySummary || [];
        rpState.agentSummary = res.agentSummary || []; rpState.remittances = res.remittances || [];
        if (!rpState.filtersReady && res.filterOptions) {
          const fo = res.filterOptions;
          $('rp-agent-filter').innerHTML = ['<option value="ALL">' + esc(t('allLabel')) + '</option>'].concat((fo.agents || []).map(a => '<option value="' + esc(a.staffId) + '">' + esc(a.fullName + ' (' + a.staffId + ')') + '</option>')).join('');
          $('rp-village-filter').innerHTML = ['<option value="ALL">' + esc(t('allLabel')) + '</option>'].concat((fo.villages || []).map(v => '<option value="' + esc(v) + '">' + esc(v) + '</option>')).join('');
          $('rp-stmt-member').innerHTML = ['<option value="">-- Select Member --</option>'].concat((fo.members || []).map(m => '<option value="' + esc(m.memberId) + '">' + esc(m.memberName + ' (' + m.memberId + ')' + (m.village ? ' - ' + m.village : '')) + '</option>')).join('');
          rpState.filtersReady = true;
        }
        const s = rpState.summary;
        $('rp-kpi-total').textContent = formatInr(s.totalCollection || 0);
        $('rp-kpi-receipts').textContent = (s.receiptCount || 0) + ' receipts';
        $('rp-kpi-cash').textContent = formatInr(s.cashTotal || 0);
        $('rp-kpi-upi').textContent = formatInr(s.upiTotal || 0);
        $('rp-kpi-remitted').textContent = formatInr(s.remittedTotal || 0);
        $('rp-kpi-pending').textContent = formatInr(s.livePendingCash || 0);
        $('rp-truncated-note').classList.toggle('d-none', !res.truncated);
        renderReportTables();
      }).catch(err => showAlert('rp-alert', err.message, 'danger'));
  }

  function renderReportTables() {
    $('rp-coll-tbody').innerHTML = rpState.collections.length
      ? rpState.collections.map(r => '<tr><td>' + esc(r.date) + '<div class="item-sub">' + esc(r.time) + '</div></td><td><strong>' + esc(r.receiptNo) + '</strong></td><td>' + esc(r.memberName) + '<div class="item-sub">' + esc(r.memberId) + '</div></td><td>' + esc(r.agentName || r.agentId) + '</td><td><span class="role-badge ' + (r.paymentMode === 'UPI' ? 'badge-status-purple' : 'badge-status-ok') + '">' + esc(r.paymentMode) + '</span></td><td>' + esc(r.upiRefNo || '-') + '</td><td class="text-right fw-bold">' + esc(formatInr(r.amount, true)) + '</td><td class="text-right">' + esc(formatInr(r.newBalance, true)) + '</td><td><button type="button" class="btn-outline-kt btn-sm-kt rp-reprint-rcp" data-id="' + esc(r.receiptNo) + '">🖨</button></td></tr>').join('')
      : '<tr><td colspan="9" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>';
    $('rp-coll-tbody').querySelectorAll('.rp-reprint-rcp').forEach(btn => btn.addEventListener('click', () => openReprintDocument('PIGMY_RECEIPT', btn.getAttribute('data-id'))));

    $('rp-daily-tbody').innerHTML = rpState.dailySummary.length
      ? rpState.dailySummary.map(d => '<tr><td><strong>' + esc(d.date) + '</strong></td><td class="text-right">' + esc(d.count) + '</td><td class="text-right text-success">' + esc(formatInr(d.cash, true)) + '</td><td class="text-right">' + esc(formatInr(d.upi, true)) + '</td><td class="text-right fw-bold">' + esc(formatInr(d.total, true)) + '</td><td class="text-right text-amber">' + esc(formatInr(d.remitted, true)) + '</td></tr>').join('')
      : '<tr><td colspan="6" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>';

    $('rp-agent-tbody').innerHTML = rpState.agentSummary.length
      ? rpState.agentSummary.map(a => '<tr><td><strong>' + esc(a.agentName) + '</strong><div class="item-sub">' + esc(a.agentId) + '</div></td><td>' + esc(a.village || '-') + '</td><td class="text-right">' + esc(formatInr(a.cash, true)) + '</td><td class="text-right">' + esc(formatInr(a.upi, true)) + '</td><td class="text-right fw-bold">' + esc(formatInr(a.total, true)) + '</td><td class="text-right">' + esc(formatInr(a.remitted, true)) + '</td><td class="text-right text-danger fw-bold">' + esc(formatInr(a.pendingCash, true)) + '</td><td class="text-right text-success fw-bold">' + esc(formatInr(a.remainingLimit, true)) + '</td></tr>').join('')
      : '<tr><td colspan="8" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>';

    $('rp-remit-tbody').innerHTML = rpState.remittances.length
      ? rpState.remittances.map(r => '<tr><td>' + esc(r.date) + '<div class="item-sub">' + esc(r.time) + '</div></td><td><strong>' + esc(r.remitId) + '</strong></td><td>' + esc(r.agentName || r.agentId) + '</td><td class="text-right fw-bold text-success">' + esc(formatInr(r.amount, true)) + '</td><td>' + esc([r.receiptRef, r.remarks].filter(Boolean).join(' • ') || '-') + '</td><td>' + esc(r.verifiedByName || r.verifiedById || '-') + '</td><td><button type="button" class="btn-outline-kt btn-sm-kt rp-reprint-vc" data-id="' + esc(r.remitId) + '">🖨</button></td></tr>').join('')
      : '<tr><td colspan="7" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>';
    $('rp-remit-tbody').querySelectorAll('.rp-reprint-vc').forEach(btn => btn.addEventListener('click', () => openReprintDocument('CASH_VOUCHER', btn.getAttribute('data-id'))));
  }

  function printActiveReportTable(format) {
    const map = {
      coll: { title: t('rptColTitle'), panelId: 'rp-panel-coll' }, daily: { title: t('rptDailyTitle'), panelId: 'rp-panel-daily' },
      agent: { title: t('rptAgentTitle'), panelId: 'rp-panel-agent' }, remit: { title: t('rptRemitTitle'), panelId: 'rp-panel-remit' }
    };
    const cfg = map[rpState.subTab]; if (!cfg) return;
    const tbl = $(cfg.panelId).querySelector('table'); if (!tbl) return;
    triggerPrint(format, '<div class="doc-preview-box">' + buildReportHeaderHtml(cfg.title, rpState.meta) + tbl.outerHTML + '</div>');
  }

  function loadMemberStatement() {
    hideAlert('rp-alert');
    const memberId = $('rp-stmt-member').value;
    if (!memberId) { showAlert('rp-alert', t('lnErrMember'), 'warning'); return; }
    setBtnLoading('rp-btn-load-stmt', true, t('loadingText'));
    callServer('getMemberStatementData', state.sessionToken, {
      memberId: memberId, fromDate: String($('rp-stmt-from').value || '').trim(), toDate: String($('rp-stmt-to').value || '').trim()
    }).then(res => {
      if (!res || !res.success) { showAlert('rp-alert', (res && res.message) || t('errServer'), 'danger'); return; }
      rpState.lastStmt = res; $('rp-stmt-result').classList.remove('d-none');
      const m = res.member || {}, sum = res.summary || {};
      $('rp-stmt-header').innerHTML = buildReportHeaderHtml(t('stmtTitle') + ' — ' + (m.memberName || m.memberId), {
        bankName: (res.meta && res.meta.bankName) || state.bankName, periodLabel: (res.meta && res.meta.periodLabel) || 'All Dates',
        scopeLabel: (m.memberId || '') + ' | ' + [m.village, m.taluk].filter(Boolean).join(', ')
      });
      $('rp-stmt-kpi').innerHTML =
        '<div class="kpi-box"><div class="kpi-label">' + esc(t('rpStmtOpening')) + '</div><div class="kpi-val">' + esc(formatInr(sum.openingBalance || 0, true)) + '</div></div>' +
        '<div class="kpi-box green-kpi"><div class="kpi-label">' + esc(t('rpStmtDeposit')) + '</div><div class="kpi-val text-success">' + esc(formatInr(sum.totalDeposit || 0, true)) + '</div></div>' +
        '<div class="kpi-box blue-kpi"><div class="kpi-label">' + esc(t('rpStmtClosing')) + '</div><div class="kpi-val text-primary">' + esc(formatInr(sum.closingBalance || 0, true)) + '</div></div>' +
        '<div class="kpi-box"><div class="kpi-label">' + esc(t('rpStmtLive')) + '</div><div class="kpi-val">' + esc(formatInr(sum.liveBalance || m.totalPigmyBalance || 0, true)) + '</div></div>';
      const hasEmail = Boolean(m.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email));
      $('rp-stmt-email-note').classList.toggle('d-none', hasEmail);
      $('rp-stmt-email-note').textContent = t('rpNoEmailWarn');
      $('rp-btn-stmt-email').disabled = !hasEmail;
      $('rp-stmt-quota').textContent = t('rpEmailQuota') + ' ' + (res.emailQuotaRemaining !== undefined ? res.emailQuotaRemaining : '-');
      const txns = res.transactions || [];
      $('rp-stmt-tbody').innerHTML = txns.length
        ? txns.map(tx => '<tr><td>' + esc(tx.date) + '</td><td><strong>' + esc(tx.receiptNo) + '</strong></td><td>' + esc(tx.agentName || tx.agentId) + '</td><td>' + esc(tx.paymentMode) + '</td><td class="text-right fw-bold text-success">' + esc(formatInr(tx.amount, true)) + '</td><td class="text-right">' + esc(formatInr(tx.newBalance, true)) + '</td></tr>').join('')
        : '<tr><td colspan="6" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>';
      const loans = res.loans || [];
      $('rp-stmt-loans-wrap').innerHTML = loans.length
        ? '<div class="table-wrap"><table class="kt-table"><thead><tr><th>Loan ID</th><th>Type</th><th class="text-right">Amount</th><th>Status</th></tr></thead><tbody>' +
          loans.map(l => '<tr><td>' + esc(l.loanId) + '</td><td>' + esc(l.loanType) + '</td><td class="text-right">' + esc(formatInr(l.amountApproved || l.amountRequested, true)) + '</td><td>' + esc(l.status) + '</td></tr>').join('') + '</tbody></table></div>'
        : '<div class="text-muted">' + esc(t('noData')) + '</div>';
    }).catch(err => showAlert('rp-alert', err.message, 'danger')).finally(() => setBtnLoading('rp-btn-load-stmt', false));
  }

  function buildStatementShareText(stmt) {
    const m = stmt.member || {}, s = stmt.summary || {};
    return [(stmt.meta && stmt.meta.bankName) || state.bankName, t('stmtTitle'), 'Member: ' + (m.memberName || '') + ' (' + (m.memberId || '') + ')',
      t('stmtPeriod') + ' ' + ((stmt.meta && stmt.meta.periodLabel) || 'All Dates'), t('rpStmtOpening') + ': ' + formatInrPlain(s.openingBalance || 0),
      t('rpStmtDeposit') + ': ' + formatInrPlain(s.totalDeposit || 0), t('rpStmtClosing') + ': ' + formatInrPlain(s.closingBalance || 0),
      t('rpStmtLive') + ': ' + formatInrPlain(s.liveBalance || m.totalPigmyBalance || 0)].join('\n');
  }

  function loadAuditLogs() {
    hideAlert('rp-alert');
    $('rp-audit-tbody').innerHTML = '<tr><td colspan="7" class="text-center py-3"><div class="spinner-border"></div></td></tr>';
    callServer('getAuditLogsData', state.sessionToken, { actionFilter: $('rp-audit-action').value || 'ALL', search: String($('rp-audit-search').value || '').trim() })
      .then(res => {
        if (!res || !res.success) { showAlert('rp-alert', (res && res.message) || t('errServer'), 'danger'); return; }
        const actSel = $('rp-audit-action');
        if (Array.isArray(res.actionTypes) && !actSel.dataset.loaded) {
          actSel.innerHTML = ['<option value="ALL">' + esc(t('allLabel')) + '</option>'].concat(res.actionTypes.map(a => '<option value="' + esc(a) + '">' + esc(a) + '</option>')).join('');
          actSel.dataset.loaded = '1';
        }
        const logs = res.logs || [];
        $('rp-audit-tbody').innerHTML = logs.length
          ? logs.map(l => '<tr><td>' + esc(l.date) + '</td><td>' + esc(l.time) + '</td><td>' + esc(l.staffName || l.staffId || '-') + '</td><td>' + esc(l.role || '-') + '</td><td><span class="role-badge">' + esc(l.action) + '</span></td><td>' + esc(l.entityId || '-') + '</td><td style="max-width:300px;word-break:break-word;">' + esc(l.details || '-') + '</td></tr>').join('')
          : '<tr><td colspan="7" class="text-center text-muted py-3">' + esc(t('noData')) + '</td></tr>';
      }).catch(err => showAlert('rp-alert', err.message, 'danger'));
  }

  /* ============================================================================
   * SECTION 11.5: SETTINGS, SMART THEME STUDIO, LOCAL QR RENEWAL & APPROVALS
   * ============================================================================ */

  function isTrustMasterUser_() {
    const u = state.user || {};
    const appId = String(state.appId || u.appId || '').trim();
    const mob = String(u.mobile || '').replace(/\D/g, '').slice(-10);
    return appId === '10001' && hasAnyRole(u, ['Super Admin']) && mob === '9164902737';
  }

  function renderThemeStudio_() {
    const wrap = $('kt-theme-studio-card');
    if (!wrap) return;
    const presets = getSortedThemePresets();
    const grid = $('ts-preset-grid');
    if (grid) {
      grid.innerHTML = presets.map((p, idx) => {
        const isActive = state.currentTheme === p.id;
        const badge = idx === 0 ? '<span class="preset-rank-badge">#1 ' + esc(t('themeMostUsed')) + '</span>' : '';
        return '<button type="button" class="preset-card' + (isActive ? ' active' : '') + '" data-preset="' + esc(p.id) + '">' +
          badge +
          '<div class="preset-swatch-bar">' + p.swatches.map(c => '<span style="background:' + esc(c) + '"></span>').join('') + '</div>' +
          '<div class="preset-name">' + esc(p.label) + '</div>' +
          '<div class="preset-meta">Rank #' + (idx + 1) + (p.uses ? (' • Used ' + p.uses + 'x') : '') + '</div>' +
        '</button>';
      }).join('');
      grid.querySelectorAll('.preset-card').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = btn.getAttribute('data-preset');
          applyThemeConfig(id, {}, true);
          syncColorPickersFromComputed_();
          renderThemeStudio_();
          if ($('set-ui-theme')) $('set-ui-theme').value = id;
          if ($('ts-msg')) $('ts-msg').textContent = 'Previewing ' + id + ' — click Save to keep.';
        });
      });
    }
    syncColorPickersFromComputed_();
  }

  function rgbToHex_(rgb) {
    if (!rgb) return '#4f46e5';
    if (rgb.charAt(0) === '#') return rgb.length === 7 ? rgb : '#4f46e5';
    const m = rgb.match(/\d+/g);
    if (!m || m.length < 3) return '#4f46e5';
    return '#' + m.slice(0, 3).map(x => ('0' + parseInt(x, 10).toString(16)).slice(-2)).join('');
  }

  function syncColorPickersFromComputed_() {
    const cs = getComputedStyle(document.documentElement);
    document.querySelectorAll('.ts-color-inp').forEach(inp => {
      const v = inp.getAttribute('data-css-var');
      const cur = (state.customThemeVars && state.customThemeVars[v]) || cs.getPropertyValue(v).trim();
      inp.value = rgbToHex_(cur);
    });
  }

  function ensureSettingsExtraPanels_() {
    const settingsTab = $('tab-settings');
    if (!settingsTab) return;

    // 1. SMART POPULAR THEME & LIVE COLOR CUSTOMIZER STUDIO (Available to ALL users!)
    if (!$('kt-theme-studio-card')) {
      const ts = document.createElement('div');
      ts.id = 'kt-theme-studio-card';
      ts.className = 'theme-studio-card mt-3';
      const pickers = [
        ['--kt-bg', t('themeBodyBg')], ['--kt-surface', t('themeCardBg')], ['--kt-text', t('themeTextColor')],
        ['--kt-input-bg', t('themeInputBg')], ['--kt-input-text', t('themeInputText')], ['--kt-input-border', t('themeInputBorder')],
        ['--kt-btn-grad-1', t('themeBtnGrad1')], ['--kt-btn-grad-2', t('themeBtnGrad2')],
        ['--kt-topbar-1', t('themeTopbar1')], ['--kt-topbar-2', t('themeTopbar2')],
        ['--kt-menu-active-1', t('themeMenuActive1')], ['--kt-menu-active-2', t('themeMenuActive2')]
      ];
      ts.innerHTML =
        '<div class="flex-between mb-2"><div><h3 class="m-0">🎨 ' + esc(t('themeStudioTitle')) + '</h3><div class="item-sub">' + esc(t('themePopularList')) + '</div></div></div>' +
        '<div id="ts-preset-grid" class="preset-grid"></div>' +
        '<div class="fw-800 mt-2 mb-1" style="font-size:0.9rem;">' + esc(t('themeEditColors')) + '</div>' +
        '<div class="color-editor-grid">' +
          pickers.map(([v, lbl]) =>
            '<label class="color-picker-row"><span class="color-picker-lbl">' + esc(lbl) + '</span>' +
            '<input type="color" class="color-picker-input ts-color-inp" data-css-var="' + esc(v) + '"></label>'
          ).join('') +
        '</div>' +
        '<div class="live-preview-mini">' +
          '<div class="lpm-topbar">Kayakanatha Trust — Live Preview</div>' +
          '<div class="lpm-body"><input class="lpm-input" value="Sample Text Input" readonly><button type="button" class="lpm-btn">Primary Button</button><span class="role-badge">Active Menu</span></div>' +
        '</div>' +
        '<div class="flex-wrap mt-3">' +
          '<button type="button" id="ts-btn-save-my" class="btn-kt-primary btn-sm-kt">💾 ' + esc(t('themeSaveMy')) + '</button>' +
          '<button type="button" id="ts-btn-save-bank" class="btn-kt-success btn-sm-kt d-none">🏦 ' + esc(t('themeSaveBank')) + '</button>' +
          '<button type="button" id="ts-btn-reset" class="btn-outline-kt btn-sm-kt">↺ ' + esc(t('themeResetDefault')) + '</button>' +
        '</div>' +
        '<div id="ts-msg" class="item-sub mt-2 fw-bold"></div>';
      settingsTab.insertBefore(ts, settingsTab.firstChild);

      ts.querySelectorAll('.ts-color-inp').forEach(inp => {
        inp.addEventListener('input', () => {
          const cssVar = inp.getAttribute('data-css-var');
          state.customThemeVars[cssVar] = inp.value;
          document.documentElement.style.setProperty(cssVar, inp.value);
        });
      });
      $('ts-btn-save-my').addEventListener('click', () => {
        applyThemeConfig(state.currentTheme, state.customThemeVars, true);
        renderThemeStudio_();
        $('ts-msg').textContent = t('themeSavedOk');
        $('ts-msg').style.color = 'var(--kt-green)';
      });
      $('ts-btn-save-bank').addEventListener('click', () => {
        if (!canEditSettings(state.user)) return;
        applyThemeConfig(state.currentTheme, state.customThemeVars, true);
        $('ts-msg').textContent = 'Saving bank default...';
        callServer('saveBankUiTheme', state.sessionToken, state.currentTheme).then(res => {
          $('ts-msg').textContent = (res && res.message) || ('Saved bank theme: ' + state.currentTheme);
        });
      });
      $('ts-btn-reset').addEventListener('click', () => {
        resetCustomTheme();
        renderThemeStudio_();
        $('ts-msg').textContent = 'Reset to VIBRANT default.';
      });
    }
    if ($('ts-btn-save-bank')) $('ts-btn-save-bank').classList.toggle('d-none', !canEditSettings(state.user));
    renderThemeStudio_();

    // 2. EOD Lock Card
    if (!$('kt-eod-theme-card')) {
      const eodCard = document.createElement('div');
      eodCard.id = 'kt-eod-theme-card';
      eodCard.className = 'kt-card mt-3';
      eodCard.innerHTML =
        '<h4 class="mb-2">Day-End (EOD) Lock Control</h4>' +
        '<div class="flex-wrap mb-2"><input id="eod-date-input" class="input-touch" style="max-width:160px;" placeholder="DD/MM/YYYY" value="' + esc(todayDdMmYyyy()) + '">' +
        '<button type="button" id="eod-btn-check" class="btn-outline-kt btn-sm-kt">Check</button>' +
        '<button type="button" id="eod-btn-lock" class="btn-kt-danger btn-sm-kt">Lock Day (EOD)</button>' +
        '<button type="button" id="eod-btn-unlock" class="btn-kt-success btn-sm-kt">Unlock (Admin)</button></div>' +
        '<div id="eod-status-text" class="item-sub">Status: Click Check</div>';
      settingsTab.appendChild(eodCard);
      const checkEod = () => callServer('getEodLockStatus', state.sessionToken, $('eod-date-input').value.trim()).then(res => {
        if (!res || !res.success) return;
        $('eod-status-text').innerHTML = res.isLocked
          ? '<span class="role-badge badge-status-danger">LOCKED</span> ' + esc(res.date) + ' by ' + esc(res.lockedBy || '-')
          : '<span class="role-badge badge-status-ok">OPEN</span> ' + esc(res.date);
      }).catch(() => {});
      $('eod-btn-check').addEventListener('click', checkEod);
      $('eod-btn-lock').addEventListener('click', () => {
        const d = $('eod-date-input').value.trim(); if (!window.confirm('Lock EOD for ' + d + '?')) return;
        callServer('lockDayEndEod', state.sessionToken, { date: d }).then(res => { showAlert('set-alert', (res && res.message) || 'Done', res && res.success ? 'success' : 'danger'); checkEod(); });
      });
      $('eod-btn-unlock').addEventListener('click', () => {
        const d = $('eod-date-input').value.trim(); if (!window.confirm('Unlock EOD for ' + d + '?')) return;
        callServer('unlockDayEndEod', state.sessionToken, { date: d }).then(res => { showAlert('set-alert', (res && res.message) || 'Done', res && res.success ? 'success' : 'danger'); checkEod(); });
      });
    }

    // 3. Trust Master Society & Renewal Approvals Cards
    if (!$('kt-reg-approvals-card')) {
      const regCard = document.createElement('div');
      regCard.id = 'kt-reg-approvals-card'; regCard.className = 'kt-card mt-3 d-none';
      regCard.innerHTML = '<div class="flex-between mb-2"><h3 class="m-0">Pending Co-Op Society Registrations</h3><button type="button" id="kt-btn-refresh-regs" class="btn-outline-kt btn-sm-kt">Refresh</button></div><div class="table-wrap"><table class="kt-table"><thead><tr><th>Date</th><th>Society / Place</th><th>Contact</th><th>Size</th><th>Status</th><th>Action / AppID</th></tr></thead><tbody id="kt-reg-tbody"></tbody></table></div>';
      settingsTab.appendChild(regCard);
      $('kt-btn-refresh-regs').addEventListener('click', loadRegApprovals_);
    }
    if (!$('kt-ren-approvals-card')) {
      const renCard = document.createElement('div');
      renCard.id = 'kt-ren-approvals-card'; renCard.className = 'kt-card mt-3 d-none';
      renCard.innerHTML = '<div class="flex-between mb-2"><h3 class="m-0">Pending Renewal / Denige Payment Requests</h3><button type="button" id="kt-btn-refresh-rens" class="btn-outline-kt btn-sm-kt">Refresh</button></div><div class="table-wrap"><table class="kt-table"><thead><tr><th>Date</th><th>Society</th><th class="text-right">Amount</th><th>UTR / Ref</th><th>Status</th><th>Action</th></tr></thead><tbody id="kt-ren-tbody"></tbody></table></div>';
      settingsTab.appendChild(renCard);
      $('kt-btn-refresh-rens').addEventListener('click', loadRenewalApprovals_);
    }

    // 4. License + ZERO THIRD-PARTY Local SVG UPI QR Panel
    if (!$('kt-license-trust-panel')) {
      const wrap = document.createElement('div');
      wrap.id = 'kt-license-trust-panel'; wrap.className = 'kt-card mt-3';
      wrap.innerHTML =
        '<div class="flex-between mb-2"><div><h3 class="m-0" id="lic-panel-title">ಒಪ್ಪಂದದ ಅವಧಿ &amp; ಕಾಯಕನಾಥ ಟ್ರಸ್ಟ್ ಬೆಂಬಲ</h3><div class="item-sub" id="lic-status-sub">Checking validity...</div></div><span class="role-badge" id="lic-status-badge">ACTIVE</span></div>' +
        '<div id="lic-alert" class="kt-alert d-none"></div>' +
        '<div id="kt-soc-validity-box" class="d-none" style="padding:14px;border-radius:10px;border:1px solid #d5dde8;background:#f8fafc;margin-bottom:10px;">' +
          '<div id="kt-soc-days-msg" style="font-size:15px;font-weight:700;margin-bottom:8px;">-</div>' +
          '<div id="kt-upi-qr-wrap" class="d-none" style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px;background:#fff;border-radius:10px;border:1px solid #cbd5e1;margin-bottom:12px;">' +
            '<div id="kt-upi-qr-svg"></div>' +
            '<div style="min-width:200px;flex:1;"><div style="font-size:12px;color:#64748b;">Kayakanatha Trust Official UPI ID</div>' +
              '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:4px 0 8px;"><code id="kt-upi-id-text" style="font-size:14px;font-weight:700;color:#0f294a;background:#e7f1ff;padding:4px 8px;border-radius:6px;">-</code><button type="button" id="kt-btn-copy-upi" class="btn-outline-kt btn-sm-kt">Copy</button></div>' +
              '<a id="kt-btn-upi-app" href="#" class="btn-kt-primary btn-sm-kt" style="display:inline-block;text-decoration:none;margin-right:6px;">Pay via UPI App</a>' +
              '<button type="button" id="kt-btn-wa-renew" class="btn-outline-kt btn-sm-kt">WhatsApp Support</button></div></div>' +
          '<form id="kt-ren-req-form" class="grid-3" style="gap:10px;">' +
            '<div><label class="form-label-lg">ಪಾವತಿಸಿದ ಮೊತ್ತ (₹) *</label><input id="ren-amount" type="number" min="1" step="0.01" class="input-touch" placeholder="1000" required></div>' +
            '<div><label class="form-label-lg">UTR / Ref No. *</label><input id="ren-utr" class="input-touch" placeholder="UPI Ref / UTR Number" required></div>' +
            '<div><label class="form-label-lg">ಟಿಪ್ಪಣಿ</label><input id="ren-remarks" class="input-touch" placeholder="Annual Renewal"></div>' +
            '<div style="grid-column:1/-1;"><button type="submit" id="ren-btn-submit" class="btn-kt-success">Submit Payment Request</button></div></form>' +
        '</div>' +
        '<div id="kt-master-lic-wrap" class="d-none">' +
          '<div style="padding:12px;background:#eef2ff;border:1px solid #c7d2fe;border-radius:10px;margin-bottom:14px;">' +
            '<label class="form-label-lg">Kayakanatha Trust UPI ID</label>' +
            '<div class="flex-wrap" style="gap:8px;"><input id="master-trust-upi" class="input-touch" style="max-width:300px;" placeholder="9164902737@ybl"><button type="button" id="btn-save-trust-upi" class="btn-kt-primary btn-sm-kt">Save UPI ID</button></div>' +
          '</div>' +
          '<form id="lic-form" class="grid-3 mb-3">' +
            '<div><label class="form-label-lg">Plan Tier</label><select id="lic-tier" class="input-touch"><option value="COMMUNITY">COMMUNITY</option><option value="DEDICATED">DEDICATED</option><option value="ENTERPRISE">ENTERPRISE</option></select></div>' +
            '<div><label class="form-label-lg">Status</label><select id="lic-status" class="input-touch"><option value="ACTIVE">ACTIVE</option><option value="EXPIRED">EXPIRED</option></select></div>' +
            '<div><label class="form-label-lg">Expiry (DD/MM/YYYY)</label><input id="lic-expiry" class="input-touch" placeholder="31/12/2027"></div>' +
            '<div style="grid-column:1/-1;"><label class="form-label-lg">Notes</label><input id="lic-notes" class="input-touch"></div>' +
            '<div style="grid-column:1/-1;"><button type="submit" id="lic-btn-save" class="btn-kt-primary">Save License</button></div></form>' +
          '<h4 class="mb-2">Trust Denige Log — Total: <span id="don-total">₹0</span></h4>' +
          '<form id="don-form" class="grid-3 mb-3">' +
            '<div><label class="form-label-lg">Donor / Bank Name</label><input id="don-name" class="input-touch" required></div>' +
            '<div><label class="form-label-lg">Type</label><select id="don-type" class="input-touch"><option value="CO-OP BANK">CO-OP BANK</option><option value="PRINT PRESS">PRINT PRESS</option><option value="MEMBER">MEMBER</option></select></div>' +
            '<div><label class="form-label-lg">Mobile</label><input id="don-mobile" class="input-touch" maxlength="10"></div>' +
            '<div><label class="form-label-lg">Amount (₹)</label><input id="don-amount" type="number" min="1" step="0.01" class="input-touch" required></div>' +
            '<div><label class="form-label-lg">Purpose</label><input id="don-purpose" class="input-touch" value="Dev / AI / Internet Pool"></div>' +
            '<div><label class="form-label-lg">Receipt Ref</label><input id="don-ref" class="input-touch"></div>' +
            '<div style="grid-column:1/-1;"><button type="submit" id="don-btn-save" class="btn-kt-success">Record Denige</button></div></form>' +
          '<div class="table-wrap"><table class="kt-table"><thead><tr><th>ID</th><th>Date</th><th>Donor</th><th>Type</th><th class="text-right">Amount</th><th>Ref</th></tr></thead><tbody id="don-tbody"></tbody></table></div>' +
        '</div>';
      settingsTab.appendChild(wrap);

      $('kt-btn-copy-upi').addEventListener('click', () => KT.copyText($('kt-upi-id-text').textContent.trim(), null));
      $('kt-ren-req-form').addEventListener('submit', e => {
        e.preventDefault(); hideAlert('lic-alert'); setBtnLoading('ren-btn-submit', true, t('savingText'));
        callServer('submitRenewalPaymentRequest', state.sessionToken, { amount: round2($('ren-amount').value), utrRef: $('ren-utr').value.trim(), remarks: $('ren-remarks').value.trim() })
          .then(res => { showAlert('lic-alert', (res && res.message) || t('errServer'), res && res.success ? 'success' : 'danger'); if (res && res.success) { $('kt-ren-req-form').reset(); if (isTrustMasterUser_()) loadRenewalApprovals_(); } })
          .catch(err => showAlert('lic-alert', err.message, 'danger')).finally(() => setBtnLoading('ren-btn-submit', false));
      });
      $('btn-save-trust-upi').addEventListener('click', () => {
        setBtnLoading('btn-save-trust-upi', true, t('savingText'));
        callServer('saveTrustUpiId', state.sessionToken, $('master-trust-upi').value.trim())
          .then(res => { showAlert('lic-alert', (res && res.message) || t('errServer'), res && res.success ? 'success' : 'danger'); loadLicensePanel_(); })
          .catch(err => showAlert('lic-alert', err.message, 'danger')).finally(() => setBtnLoading('btn-save-trust-upi', false));
      });
      $('lic-form').addEventListener('submit', e => {
        e.preventDefault(); hideAlert('lic-alert'); setBtnLoading('lic-btn-save', true, t('savingText'));
        callServer('saveBankLicense', state.sessionToken, { planTier: $('lic-tier').value, status: $('lic-status').value, expiryDate: $('lic-expiry').value.trim(), notes: $('lic-notes').value.trim() })
          .then(res => { showAlert('lic-alert', (res && res.message) || t('errServer'), res && res.success ? 'success' : 'danger'); loadLicensePanel_(); })
          .catch(err => showAlert('lic-alert', err.message, 'danger')).finally(() => setBtnLoading('lic-btn-save', false));
      });
      $('don-form').addEventListener('submit', e => {
        e.preventDefault(); hideAlert('lic-alert'); setBtnLoading('don-btn-save', true, t('savingText'));
        callServer('recordTrustDonation', state.sessionToken, { donorName: $('don-name').value.trim(), donorType: $('don-type').value, mobile: $('don-mobile').value.trim(), amount: round2($('don-amount').value), purpose: $('don-purpose').value.trim(), receiptRef: $('don-ref').value.trim() })
          .then(res => { if (res && res.success) { $('don-form').reset(); $('don-purpose').value = 'Dev / AI / Internet Pool'; } showAlert('lic-alert', (res && res.message) || 'Done', res && res.success ? 'success' : 'danger'); loadLicensePanel_(); })
          .catch(err => showAlert('lic-alert', err.message, 'danger')).finally(() => setBtnLoading('don-btn-save', false));
      });
    }
  }

  function loadRenewalApprovals_() {
    const card = $('kt-ren-approvals-card'); if (!card) return;
    if (!isTrustMasterUser_()) { card.classList.add('d-none'); return; }
    card.classList.remove('d-none');
    callServer('getRenewalRequests', state.sessionToken).then(res => {
      const tb = $('kt-ren-tbody'); if (!res || !res.success) { card.classList.add('d-none'); return; }
      const rows = res.requests || [];
      tb.innerHTML = rows.length ? rows.map(r => {
        const badge = r.status === 'VERIFIED' ? 'badge-status-ok' : (r.status === 'REJECTED' ? 'badge-status-danger' : 'badge-status-warn');
        const act = r.status === 'PENDING' ? '<button type="button" class="btn-kt-success btn-sm-kt kt-ren-ver" data-id="' + esc(r.reqId) + '">Verify &amp; +1 Yr</button> <button type="button" class="btn-outline-kt btn-sm-kt kt-ren-rej" data-id="' + esc(r.reqId) + '">Reject</button>' : esc(r.newExpiryDate || r.status);
        return '<tr><td>' + esc(r.date) + '</td><td><strong>' + esc(r.bankName) + '</strong><div class="item-sub">#' + esc(r.appId) + '</div></td><td class="text-right fw-bold">' + esc(formatInr(r.amount, true)) + '</td><td><code>' + esc(r.utrRef) + '</code></td><td><span class="role-badge ' + badge + '">' + esc(r.status) + '</span></td><td>' + act + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="text-center text-muted py-2">No renewal requests yet.</td></tr>';
      tb.querySelectorAll('.kt-ren-ver').forEach(btn => btn.addEventListener('click', () => {
        const exp = window.prompt('Leave blank for +1 Year or DD/MM/YYYY:', ''); if (exp === null) return;
        callServer('verifyRenewalRequest', state.sessionToken, { reqId: btn.getAttribute('data-id'), action: 'VERIFY', newExpiryDate: exp.trim() }).then(r => { showAlert('set-alert', (r && r.message) || 'Done', r && r.success ? 'success' : 'danger'); loadRenewalApprovals_(); loadLicensePanel_(); });
      }));
      tb.querySelectorAll('.kt-ren-rej').forEach(btn => btn.addEventListener('click', () => {
        const reason = window.prompt('Rejection reason:', 'UTR not received'); if (reason === null) return;
        callServer('verifyRenewalRequest', state.sessionToken, { reqId: btn.getAttribute('data-id'), action: 'REJECT', remarks: reason }).then(() => loadRenewalApprovals_());
      }));
    }).catch(() => card.classList.add('d-none'));
  }

  function loadRegApprovals_() {
    const card = $('kt-reg-approvals-card'); if (!card) return;
    if (!isTrustMasterUser_()) { card.classList.add('d-none'); return; }
    card.classList.remove('d-none');
    callServer('getRegistrationRequests', state.sessionToken).then(res => {
      const tb = $('kt-reg-tbody'); if (!res || !res.success) { card.classList.add('d-none'); return; }
      const rows = res.requests || [];
      tb.innerHTML = rows.length ? rows.map(r => {
        const badge = r.status === 'APPROVED' ? 'badge-status-ok' : (r.status === 'REJECTED' ? 'badge-status-danger' : 'badge-status-warn');
        const act = r.status === 'PENDING' ? '<button type="button" class="btn-kt-success btn-sm-kt kt-reg-app" data-id="' + esc(r.requestId) + '">Approve</button> <button type="button" class="btn-outline-kt btn-sm-kt kt-reg-rej" data-id="' + esc(r.requestId) + '">Reject</button>' : esc(r.generatedAppId ? ('#' + r.generatedAppId) : r.status);
        return '<tr><td>' + esc(r.date) + '</td><td><strong>' + esc(r.bankName) + '</strong><div class="item-sub">' + esc([r.taluk, r.district].filter(Boolean).join(', ')) + '</div></td><td>' + esc(r.contactName) + '<div class="item-sub">' + esc(r.mobile) + '</div></td><td>' + esc((r.expectedAgents || '-') + '/' + (r.expectedMembers || '-')) + '</td><td><span class="role-badge ' + badge + '">' + esc(r.status) + '</span></td><td>' + act + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="text-center text-muted py-2">No requests yet.</td></tr>';
      tb.querySelectorAll('.kt-reg-app').forEach(btn => btn.addEventListener('click', () => {
        const code = window.prompt('Bank Code (blank for auto):', ''); if (code === null) return;
        callServer('approveBankRegistration', state.sessionToken, { requestId: btn.getAttribute('data-id'), bankCode: code.trim() }).then(r => {
          if (r && r.shareMessage) window.prompt('Copy WhatsApp Message:', r.shareMessage);
          loadRegApprovals_();
        });
      }));
      tb.querySelectorAll('.kt-reg-rej').forEach(btn => btn.addEventListener('click', () => {
        const reason = window.prompt('Rejection reason:', 'Incomplete details'); if (reason === null) return;
        callServer('rejectBankRegistration', state.sessionToken, { requestId: btn.getAttribute('data-id'), remarks: reason }).then(() => loadRegApprovals_());
      }));
    }).catch(() => card.classList.add('d-none'));
  }

  function loadLicensePanel_() {
    ensureSettingsExtraPanels_();
    callServer('getBankLicenseAndDonations', state.sessionToken).then(res => {
      if (!res || !res.success) return;
      const lic = res.license || {}, isMaster = Boolean(res.isTrustMaster);
      const daysLeft = (typeof lic.daysLeft === 'number') ? lic.daysLeft : null;
      const expired = String(lic.status || '').toUpperCase() === 'EXPIRED' || (daysLeft !== null && daysLeft < 0);
      const expiringSoon = !expired && daysLeft !== null && daysLeft <= 30;
      const trustMob = String(res.trustSupportMobile || '9164902737');
      const trustUpi = String(res.trustUpiId || '').trim();

      $('lic-status-badge').textContent = expired ? 'EXPIRED' : (expiringSoon ? (daysLeft + ' DAYS LEFT') : (lic.status || 'ACTIVE'));
      $('lic-status-badge').className = 'role-badge ' + (expired ? 'badge-status-danger' : (expiringSoon ? 'badge-status-warn' : 'badge-status-ok'));
      $('lic-status-sub').textContent = (lic.planTier || 'COMMUNITY') + ' • Valid till: ' + (lic.expiryDate || '-');

      const valBox = $('kt-soc-validity-box');
      if (valBox) {
        valBox.classList.toggle('d-none', isMaster);
        if (!isMaster) {
          $('kt-soc-days-msg').textContent = expired
            ? 'ನಿಮ್ಮ ಅವಧಿ ಮುಗಿದಿದೆ! ಮುಂದುವರೆಯಲು Recharge ಮಾಡಿಕೊಳ್ಳಿ.'
            : ('ಒಪ್ಪಂದದ ಅವಧಿ: ' + (lic.expiryDate || '-') + (daysLeft !== null ? (' (' + daysLeft + ' ದಿನಗಳು ಉಳಿದಿವೆ)') : ''));
          const qrWrap = $('kt-upi-qr-wrap');
          if (qrWrap && trustUpi) {
            qrWrap.classList.remove('d-none');
            const upiUri = 'upi://pay?pa=' + encodeURIComponent(trustUpi) + '&pn=' + encodeURIComponent('Kayakanatha Trust') + '&tn=' + encodeURIComponent('AppID_' + (state.appId || '')) + '&cu=INR';
            $('kt-upi-id-text').textContent = trustUpi;
            $('kt-upi-qr-svg').innerHTML = generateQrSvg(upiUri, 144);
            $('kt-btn-upi-app').href = upiUri;
          } else if (qrWrap) qrWrap.classList.add('d-none');
          $('kt-btn-wa-renew').onclick = () => shareWhatsApp(trustMob, 'Kayakanatha Trust Renewal — ' + state.bankName + ' (#' + state.appId + ')');
        }
      }
      $('kt-master-lic-wrap').classList.toggle('d-none', !isMaster);
      if (isMaster) {
        if ($('master-trust-upi')) $('master-trust-upi').value = trustUpi;
        $('lic-tier').value = lic.planTier || 'COMMUNITY';
        $('lic-status').value = expired ? 'EXPIRED' : 'ACTIVE';
        $('lic-expiry').value = lic.expiryDate || '';
        $('lic-notes').value = lic.notes || '';
        $('don-total').textContent = formatInr(res.totalDonated || 0, true);
        const rows = res.donations || [];
        $('don-tbody').innerHTML = rows.length ? rows.map(d => '<tr><td>' + esc(d.donationId) + '</td><td>' + esc(d.date) + '</td><td><strong>' + esc(d.donorName) + '</strong></td><td>' + esc(d.donorType) + '</td><td class="text-right fw-bold">' + esc(formatInr(d.amount, true)) + '</td><td>' + esc(d.receiptRef || '-') + '</td></tr>').join('') : '<tr><td colspan="6" class="text-center text-muted">' + esc(t('noData')) + '</td></tr>';
      }
    }).catch(() => {});
  }

  function ensureSettingsCertFields_() {
    if ($('set-reg-no')) return;
    const anchor = $('set-btn-save');
    if (!anchor || !anchor.parentNode) return;
    const wrap = document.createElement('div');
    wrap.id = 'set-cert-profile-box';
    wrap.style.cssText = 'margin:10px 0;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;';
    wrap.innerHTML =
      '<div style="font-weight:700;font-size:13px;margin-bottom:8px;color:#0f172a;">Official Bank Profile (For Share Certificate &amp; FD Bond)</div>' +
      '<div class="grid-2" style="gap:8px;"><div class="form-group"><label class="form-label-lg">Registration No.</label><input id="set-reg-no" class="input-touch"></div>' +
      '<div class="form-group"><label class="form-label-lg">Official Phone</label><input id="set-bank-phone" class="input-touch"></div></div>' +
      '<div class="form-group"><label class="form-label-lg">Full Address</label><input id="set-bank-address" class="input-touch"></div>' +
      '<div class="grid-2" style="gap:8px;align-items:center;"><div class="form-group" style="margin-bottom:0;"><label class="form-label-lg">Bank Logo</label><input id="set-logo-url" class="input-touch">' +
        '<div style="display:flex;gap:8px;margin-top:6px;"><input id="set-logo-file" type="file" accept="image/*" style="display:none;"><button type="button" id="set-btn-logo-up" class="btn-kt-primary btn-sm-kt">Upload Logo</button><span id="set-logo-hint" class="item-sub">No logo</span></div></div>' +
        '<img id="set-logo-preview" src="" alt="Logo" style="width:60px;height:60px;object-fit:contain;border:1px solid #cbd5e1;border-radius:6px;display:none;"></div>' +
      '<div class="form-group" style="margin-top:10px;margin-bottom:0;border-top:1px dashed #cbd5e1;padding-top:8px;">' +
        '<label class="form-label-lg">Shared Certificate Background (BOTH Share Certificate &amp; FD Bond — 297×140 mm)</label>' +
        '<input id="set-cert-bg-url" class="input-touch">' +
        '<div style="display:flex;gap:8px;margin-top:6px;flex-wrap:wrap;"><input id="set-cert-bg-file" type="file" accept="image/*" style="display:none;"><button type="button" id="set-btn-bg-up" class="btn-kt-primary btn-sm-kt">Upload Shared BG</button><span id="set-bg-hint" class="item-sub">Used for both Share Certificate &amp; FD Bond</span></div>' +
        '<img id="set-bg-preview" src="" alt="BG" style="width:100%;max-width:340px;aspect-ratio:297/140;object-fit:cover;border:1px solid #cbd5e1;border-radius:6px;margin-top:6px;display:none;"></div>';
    anchor.parentNode.insertBefore(wrap, anchor);
    $('set-logo-url').addEventListener('input', () => { const u = $('set-logo-url').value.trim(); $('set-logo-preview').style.display = u ? 'block' : 'none'; if (u) $('set-logo-preview').src = u; });
    $('set-cert-bg-url').addEventListener('input', () => { const u = $('set-cert-bg-url').value.trim(); $('set-bg-preview').style.display = u ? 'block' : 'none'; if (u) $('set-bg-preview').src = u; });
    $('set-btn-logo-up').addEventListener('click', () => { if (canEditSettings(state.user)) $('set-logo-file').click(); });
    $('set-btn-bg-up').addEventListener('click', () => { if (canEditSettings(state.user)) $('set-cert-bg-file').click(); });
    const bindUp = (inp, type, btnId, urlId, hintId, dim, mime) => inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      $(hintId).textContent = 'Uploading...'; setBtnLoading(btnId, true, 'Uploading...');
      compressImageToDataUrl_(f, dim, 0.86, mime).then(d => callServer('uploadBankAsset', state.sessionToken, type, d, f.name)).then(res => {
        if (!res || !res.success) { showAlert('set-alert', (res && res.message) || 'Failed', 'danger'); return; }
        $(urlId).value = res.url; $(urlId).dispatchEvent(new Event('input'));
        state.bankProfile = state.bankProfile || {};
        if (type === 'LOGO') state.bankProfile.logoUrl = res.url; else state.bankProfile.certBgUrl = res.url;
        showAlert('set-alert', res.message, 'success');
      }).catch(err => showAlert('set-alert', err.message, 'danger')).finally(() => { setBtnLoading(btnId, false); inp.value = ''; });
    });
    bindUp($('set-logo-file'), 'LOGO', 'set-btn-logo-up', 'set-logo-url', 'set-logo-hint', 450, 'image/png');
    bindUp($('set-cert-bg-file'), 'CERT_BG', 'set-btn-bg-up', 'set-cert-bg-url', 'set-bg-hint', 1800, 'image/jpeg');
  }

  function loadSettingsModule() {
    hideAlert('set-alert'); ensureSettingsCertFields_(); ensureSettingsExtraPanels_();
    const editable = canEditSettings(state.user);
    $('set-readonly-note').classList.toggle('d-none', editable);
    ['set-bank-name', 'set-bank-code', 'set-reg-no', 'set-bank-phone', 'set-bank-address', 'set-logo-url', 'set-cert-bg-url', 'set-upi-id', 'set-default-rate', 'set-count-upi', 'set-ui-theme', 'set-branch-cash-limit', 'set-btn-save'].forEach(id => {
      if ($(id)) $(id).disabled = !editable;
    });
    if (isFieldAgentOnly(state.user)) { loadLicensePanel_(); return; }
    callServer('getBankSettings', state.sessionToken).then(res => {
      if (!res || !res.success) return;
      const s = res.settings || res;
      $('set-bank-name').value = s.bankName || state.bankName || '';
      $('set-bank-code').value = s.bankCode || 'KT';
      if ($('set-reg-no')) $('set-reg-no').value = s.regNo || '';
      if ($('set-bank-phone')) $('set-bank-phone').value = s.phone || '';
      if ($('set-bank-address')) $('set-bank-address').value = s.address || '';
      if ($('set-logo-url')) { $('set-logo-url').value = s.logoUrl || ''; $('set-logo-url').dispatchEvent(new Event('input')); }
      if ($('set-cert-bg-url')) { $('set-cert-bg-url').value = s.certBgUrl || ''; $('set-cert-bg-url').dispatchEvent(new Event('input')); }
      if ($('set-branch-cash-limit')) $('set-branch-cash-limit').value = String(toNum(s.branchCashLimit || 50000));
      if ($('set-ui-theme')) $('set-ui-theme').value = s.uiTheme || 'VIBRANT';
      $('set-upi-id').value = s.upiId || '';
      $('set-default-rate').value = String(toNum(s.defaultInterestRatePct || 12));
      $('set-count-upi').value = (s.countUpiInLimit === false || String(s.countUpiInLimit).toUpperCase() === 'NO') ? 'NO' : 'YES';
      state.bankProfile = { bankName: s.bankName || state.bankName || '', regNo: s.regNo || '', address: s.address || '', phone: s.phone || '', logoUrl: s.logoUrl || '', certBgUrl: s.certBgUrl || '' };
    }).catch(() => {});
    loadLicensePanel_(); loadRegApprovals_(); loadRenewalApprovals_();
  }

  function handleSettingsSubmit(e) {
    e.preventDefault(); if (!canEditSettings(state.user)) return; hideAlert('set-alert');
    const payload = {
      bankName: String($('set-bank-name').value || '').trim(),
      bankCode: String($('set-bank-code').value || '').trim().toUpperCase(),
      regNo: $('set-reg-no') ? String($('set-reg-no').value || '').trim() : '',
      phone: $('set-bank-phone') ? String($('set-bank-phone').value || '').trim() : '',
      address: $('set-bank-address') ? String($('set-bank-address').value || '').trim() : '',
      logoUrl: $('set-logo-url') ? String($('set-logo-url').value || '').trim() : '',
      certBgUrl: $('set-cert-bg-url') ? String($('set-cert-bg-url').value || '').trim() : '',
      branchCashLimit: $('set-branch-cash-limit') ? toNum($('set-branch-cash-limit').value) : 50000,
      uiTheme: $('set-ui-theme') ? $('set-ui-theme').value : state.currentTheme,
      upiId: String($('set-upi-id').value || '').trim(),
      defaultInterestRatePct: toNum($('set-default-rate').value),
      countUpiInLimit: $('set-count-upi').value === 'YES'
    };
    setBtnLoading('set-btn-save', true, t('savingText'));
    callServer('saveBankSettings', state.sessionToken, payload).then(res => {
      if (!res || !res.success) { showAlert('set-alert', (res && res.message) || t('errServer'), 'danger'); return; }
      state.bankName = payload.bankName || state.bankName;
      state.bankProfile = { bankName: payload.bankName, regNo: payload.regNo, address: payload.address, phone: payload.phone, logoUrl: payload.logoUrl, certBgUrl: payload.certBgUrl };
      if (payload.uiTheme) { applyThemeConfig(payload.uiTheme, state.customThemeVars, true); renderThemeStudio_(); }
      updateHeaderMeta();
      showAlert('set-alert', res.message || 'Settings saved successfully.', 'success');
    }).catch(err => showAlert('set-alert', err.message, 'danger')).finally(() => setBtnLoading('set-btn-save', false));
  }

  function bindModuleEvents() {
    $('st-btn-refresh').addEventListener('click', loadStaffModule);
    $('st-btn-add-top').addEventListener('click', openNewStaffForm);
    $('st-tab-list').addEventListener('click', () => setStaffSubTab('list'));
    $('st-tab-form').addEventListener('click', openNewStaffForm);
    $('st-tab-vacancy').addEventListener('click', () => setStaffSubTab('vacancy'));
    $('st-btn-cancel').addEventListener('click', () => setStaffSubTab('list'));
    $('st-search').addEventListener('input', e => { stState.search = String(e.target.value || '').trim().toLowerCase(); renderStaffList(); });
    document.querySelectorAll('#st-filter-strip .filter-pill').forEach(btn => btn.addEventListener('click', () => {
      stState.filter = btn.getAttribute('data-filter') || 'ALL';
      document.querySelectorAll('#st-filter-strip .filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active'); renderStaffList();
    }));
    $('st-form').addEventListener('submit', handleStaffSubmit);
    $('st-loc-form').addEventListener('submit', handleLocationSave);
    $('st-photo-input').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      $('st-photo-status').textContent = t('imgCompressing');
      compressImage(f).then(d => { stState.photoDataUrl = d; $('st-photo-preview').innerHTML = '<img src="' + d + '" style="width:100%;height:100%;object-fit:cover;">'; $('st-photo-status').textContent = t('imgReady'); $('st-btn-clear-photo').classList.remove('d-none'); }).catch(err => showAlert('st-alert', err.message, 'warning'));
    });
    $('st-btn-clear-photo').addEventListener('click', resetStaffPhotoPreview);

    $('mb-btn-refresh').addEventListener('click', loadMembersModule);
    $('mb-btn-add-top').addEventListener('click', openNewMemberForm);
    $('mb-tab-list').addEventListener('click', () => setMemberSubTab('list'));
    $('mb-tab-form').addEventListener('click', openNewMemberForm);
    $('mb-btn-cancel').addEventListener('click', () => setMemberSubTab('list'));
    $('mb-search').addEventListener('input', e => { mbState.search = String(e.target.value || '').trim().toLowerCase(); renderMembersList(); });
    $('mb-form').addEventListener('submit', handleMemberSubmit);
    $('mb-photo-input').addEventListener('change', e => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      $('mb-photo-status').textContent = t('imgCompressing');
      compressImage(f).then(d => { mbState.photoDataUrl = d; $('mb-photo-preview').innerHTML = '<img src="' + d + '" style="width:100%;height:100%;object-fit:cover;">'; $('mb-photo-status').textContent = t('imgReady'); $('mb-btn-clear-photo').classList.remove('d-none'); }).catch(err => showAlert('mb-alert', err.message, 'warning'));
    });
    $('mb-btn-clear-photo').addEventListener('click', resetMemberPhoto);

    $('ln-btn-refresh').addEventListener('click', loadLoansModule);
    $('ln-tab-queue').addEventListener('click', () => setLoanSubTab('queue'));
    $('ln-tab-apply').addEventListener('click', () => setLoanSubTab('apply'));
    $('ln-search').addEventListener('input', e => { lnState.search = String(e.target.value || '').trim().toLowerCase(); renderLoansQueue(); });
    document.querySelectorAll('#ln-filter-strip .filter-pill').forEach(btn => btn.addEventListener('click', () => {
      lnState.filter = btn.getAttribute('data-filter') || 'ALL';
      document.querySelectorAll('#ln-filter-strip .filter-pill').forEach(b => b.classList.remove('active'));
      btn.classList.add('active'); renderLoansQueue();
    }));
    ['ln-req-amt', 'ln-rate', 'ln-tenure'].forEach(id => $(id).addEventListener('input', updateLoanEmiPreview));
    $('ln-form-apply').addEventListener('submit', handleLoanApply);
    $('ml-btn-close').addEventListener('click', closeLoanActionModal);
    $('modal-loan-action').addEventListener('click', e => { if (e.target === $('modal-loan-action')) closeLoanActionModal(); });
    $('ml-btn-approve').addEventListener('click', () => processLoanDecision('APPROVE'));
    $('ml-btn-reject').addEventListener('click', () => processLoanDecision('REJECT'));

    $('rp-btn-refresh').addEventListener('click', () => {
      if (rpState.subTab === 'audit') loadAuditLogs();
      else if (rpState.subTab === 'stmt' && $('rp-stmt-member').value) loadMemberStatement();
      else loadReportsDashboard();
    });
    document.querySelectorAll('[data-rp]').forEach(btn => btn.addEventListener('click', () => setReportSubTab(btn.getAttribute('data-rp'))));
    $('rp-preset-today').addEventListener('click', () => { const td = todayDdMmYyyy(); $('rp-from-date').value = td; $('rp-to-date').value = td; loadReportsDashboard(); });
    $('rp-preset-month').addEventListener('click', () => { $('rp-from-date').value = monthStartDdMmYyyy(); $('rp-to-date').value = todayDdMmYyyy(); loadReportsDashboard(); });
    $('rp-preset-all').addEventListener('click', () => { $('rp-from-date').value = ''; $('rp-to-date').value = ''; loadReportsDashboard(); });
    $('rp-btn-apply').addEventListener('click', loadReportsDashboard);
    $('rp-btn-reset').addEventListener('click', () => { $('rp-from-date').value = ''; $('rp-to-date').value = ''; $('rp-pay-mode').value = 'ALL'; $('rp-agent-filter').value = 'ALL'; $('rp-village-filter').value = 'ALL'; $('rp-search').value = ''; loadReportsDashboard(); });
    $('rp-btn-print-a4').addEventListener('click', () => printActiveReportTable('a4'));
    $('rp-btn-print-a5').addEventListener('click', () => printActiveReportTable('a5'));
    $('rp-btn-load-stmt').addEventListener('click', loadMemberStatement);
    $('rp-btn-stmt-print-a4').addEventListener('click', () => { if (rpState.lastStmt) triggerPrint('a4', '<div class="doc-preview-box">' + $('rp-stmt-result').innerHTML + '</div>'); });
    $('rp-btn-stmt-print-a5').addEventListener('click', () => { if (rpState.lastStmt) triggerPrint('a5', '<div class="doc-preview-box">' + $('rp-stmt-result').innerHTML + '</div>'); });
    $('rp-btn-stmt-wa').addEventListener('click', () => { if (rpState.lastStmt) shareWhatsApp(rpState.lastStmt.member.mobile, buildStatementShareText(rpState.lastStmt)); });
    $('rp-btn-stmt-sms').addEventListener('click', () => { if (rpState.lastStmt) shareSms(rpState.lastStmt.member.mobile, buildStatementShareText(rpState.lastStmt)); });
    $('rp-btn-stmt-email').addEventListener('click', () => {
      if (!rpState.lastStmt || !rpState.lastStmt.member) return;
      setBtnLoading('rp-btn-stmt-email', true, 'Sending...');
      callServer('emailMemberStatement', state.sessionToken, { memberId: rpState.lastStmt.member.memberId, fromDate: String($('rp-stmt-from').value || '').trim(), toDate: String($('rp-stmt-to').value || '').trim() })
        .then(res => { showAlert('rp-alert', (res && res.message) || t('errServer'), res && res.success ? 'success' : 'danger'); if (res && res.emailQuotaRemaining !== undefined) $('rp-stmt-quota').textContent = t('rpEmailQuota') + ' ' + res.emailQuotaRemaining; })
        .catch(err => showAlert('rp-alert', err.message, 'danger')).finally(() => setBtnLoading('rp-btn-stmt-email', false));
    });
    $('rp-btn-load-audit').addEventListener('click', loadAuditLogs);

    $('set-btn-refresh').addEventListener('click', loadSettingsModule);
    $('set-form').addEventListener('submit', handleSettingsSubmit);
  }

  KT.moduleLoaders.staff = loadStaffModule;
  KT.moduleLoaders.members = loadMembersModule;
  KT.moduleLoaders.loans = loadLoansModule;
  KT.moduleLoaders.reports = loadReportsDashboard;
  KT.moduleLoaders.settings = loadSettingsModule;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindModuleEvents);
  else bindModuleEvents();
})();
