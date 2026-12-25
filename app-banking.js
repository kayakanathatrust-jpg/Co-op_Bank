/**
 * ============================================================================
 * Kayakanatha Trust - Co-Op Bank Andolana
 * File 12 of 12: App_Banking.html (MEGA UPDATE v4.0 — Core Banking + FD + Shared Cert)
 *   - SECTION 12.1 : Helpers, Print Window & Watermark Utilities
 *   - SECTION 12.2 : Shared 297×140mm Certificate Engine (Share Cert + FD Bond)
 *   - SECTION 12.3 : Core Banking Shell & Sub-Tabs (SB/RD/FD/Shares/Transfer/EMI/Banks/Pool/Daybook)
 *   - SECTION 12.4 : Overview Renderer, FD Maturity Calculator & Denomination Counter
 *   - SECTION 12.5 : Loan Statement, Daybook (incl. FD) & Panchayath Pool Loaders
 *   - SECTION 12.6 : Event Bindings (SB, RD, FD, Shares, Transfer, EMI, Banks, Pool)
 *   - SECTION 12.7 : Read-Only Member Passbook Portal (incl. FD Accounts)
 * ============================================================================
 */
(function() {
  'use strict';

  /* ============================================================================
   * SECTION 12.1: HELPERS, PRINT WINDOW & WATERMARK UTILITIES
   * ============================================================================ */

  const bkCache = { data: null, fdRows: [], ts: 0 };
  const CACHE_TTL_MS = 2 * 60 * 1000;
  let lastDaybookNetCash = 0;
  let lastLoanStmt = null;
  const SH_CFG_KEY = 'KT_SHARE_PRINT_CFG_V2';
  const ALIGN_KEY = 'KT_SC_ALIGN_297x140_V1';

  function kt() { return window.KT; }
  function $(id) { return document.getElementById(id); }

  function esc(v) {
    return String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function inr(v) {
    const n = parseFloat(v) || 0;
    return '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  }
  function num(v) {
    const n = parseFloat(String(v === null || v === undefined ? '' : v).replace(/,/g, '').trim());
    return isFinite(n) ? n : 0;
  }
  function getSocietyName() {
    const KT = kt();
    const s = KT && KT.state ? KT.state : {};
    return (s.bankProfile && s.bankProfile.bankName) || s.bankName || 'Co-Operative Society';
  }
  function showMsg(text, type) {
    const el = $('bk-alert'); if (!el) return;
    el.className = 'kt-alert kt-alert-' + (type || 'info');
    el.textContent = text; el.classList.remove('d-none');
    if (type === 'success') setTimeout(() => el.classList.add('d-none'), 4500);
  }
  function hideMsg() { const el = $('bk-alert'); if (el) el.classList.add('d-none'); }

  function loadSharePrintCfg() {
    try { const raw = localStorage.getItem(SH_CFG_KEY); if (raw) return JSON.parse(raw); } catch (e) {}
    return { mode: 'COLOR', topMm: 0, leftMm: 0 };
  }
  function saveSharePrintCfg() {
    try {
      const cfg = {
        mode: $('bk-sh-print-mode') ? $('bk-sh-print-mode').value : 'COLOR',
        topMm: $('bk-sh-print-top') ? (parseFloat($('bk-sh-print-top').value) || 0) : 0,
        leftMm: $('bk-sh-print-left') ? (parseFloat($('bk-sh-print-left').value) || 0) : 0
      };
      localStorage.setItem(SH_CFG_KEY, JSON.stringify(cfg));
      return cfg;
    } catch (e) { return { mode: 'COLOR', topMm: 0, leftMm: 0 }; }
  }

  function buildWatermarkSvgDataUri(bankName) {
  const safeName = String(bankName || 'CO-OP BANK')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="220" height="110">' +
      '<g transform="rotate(-24 110 55)">' +
        '<text x="10" y="45" font-family="Arial, sans-serif" font-size="13" ' +
              'font-weight="700" fill="#1e3a8a" fill-opacity="0.06" letter-spacing="1">' +
          safeName +
        '</text>' +
        '<text x="90" y="95" font-family="Arial, sans-serif" font-size="11" ' +
              'font-weight="600" fill="#1e3a8a" fill-opacity="0.045" letter-spacing="1">' +
          safeName +
        '</text>' +
      '</g>' +
    '</svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

  function fetchBankProfileAndMember(memberId) {
    const KT = kt();
    const token = KT.state.sessionToken;
    const pBank = (KT.state.bankProfile && KT.state.bankProfile.bankName)
      ? Promise.resolve(KT.state.bankProfile)
      : KT.callServer('getBankSettings', token).then(res => {
          const s = (res && res.settings) ? res.settings : {};
          const bp = { bankName: s.bankName || getSocietyName(), regNo: s.regNo || '', address: s.address || '', phone: s.phone || '', logoUrl: s.logoUrl || '', certBgUrl: s.certBgUrl || '' };
          KT.state.bankProfile = bp;
          return bp;
        }).catch(() => ({ bankName: getSocietyName(), regNo: '', address: '', phone: '', logoUrl: '', certBgUrl: '' }));
    if (!memberId) return pBank.then(bank => ({ bank, member: null }));

    const targetId = String(memberId).trim();
    const memCache = (window.KT && KT.state && Array.isArray(KT.state.members)) ? KT.state.members : null;
    const cachedHit = memCache ? memCache.find(m => String(m.MemberID || m.memberId || '').trim() === targetId) : null;

    const pMem = cachedHit
      ? Promise.resolve(cachedHit)
      : KT.callServer('getMembersDirectory', token).then(res => {
          const list = (res && (res.members || res.rows || res.data)) || [];
          if (window.KT && KT.state) KT.state.members = list;
          return list.find(m => String(m.MemberID || m.memberId || '').trim() === targetId) || null;
        }).catch(() => null);

    return Promise.all([pBank, pMem]).then(([bank, member]) => ({ bank, member }));
  }

  function openPrintWindow(title, htmlBody, pageCss, extraToolbarHtml, extraScript, existingWin) {
    const win = existingWin && !existingWin.closed ? existingWin : window.open('', '_blank', 'width=1280,height=720');
    if (!win) { showMsg('Popup blocked! Allow popups in browser to print PDF.', 'danger'); return; }
    win.document.open();
    win.document.write(
      '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(title) + '</title>' +
      '<style>*{box-sizing:border-box;-webkit-print-color-adjust:exact !important;print-color-adjust:exact !important;}' +
      'body{font-family:Arial,sans-serif;margin:0;padding:10px;color:#0f172a;background:#e2e8f0;}' +
      '.no-print{display:flex;gap:8px;flex-wrap:wrap;align-items:center;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;margin:0 auto 10px;max-width:297mm;font-size:11px;}' +
      '.adj-grp{display:flex;align-items:center;gap:4px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:3px 6px;}' +
      '.adj-grp input[type="number"]{width:48px;padding:2px 4px;border:1px solid #cbd5e1;border-radius:4px;font-size:11px;}' +
      '.pbtn{padding:6px 12px;border:0;border-radius:6px;background:#1d4ed8;color:#fff;font-weight:700;cursor:pointer;font-size:11px;}' +
      '.pbtn.ok{background:#15803d;}.pbtn.sec{background:#475569;}' + (pageCss || '') +
      '@media print{.no-print{display:none !important;} body{padding:0;background:#fff;}}</style></head><body>' +
      '<div class="no-print">' + (extraToolbarHtml || '<span style="color:#334155;margin-right:auto;">Size: 297.0 mm × 140.0 mm • Enable "Background graphics"</span>') +
      '<button class="pbtn" onclick="window.print()">Print / PDF</button><button class="pbtn sec" onclick="window.close()">Close</button></div>' +
      htmlBody + (extraScript ? ('<script>' + extraScript + '<' + '/script>') : '') + '</body></html>'
    );
    win.document.close();
  }

  /* ============================================================================
   * SECTION 12.2: SHARED 297×140mm CERTIFICATE ENGINE (SHARE CERT + FD BOND)
   * ============================================================================ */

  async function resolveCertPhotoDataUrl_(mem) {
    const existing = String((mem && (mem.photoDataUrl || mem.PhotoDataUrl)) || '');
    if (existing.indexOf('data:image/') === 0) return existing;

    const fileId = String((mem && (mem.PhotoFileId || mem.photoFileId)) || '').trim();
    if (!fileId) return '';

    try {
      if (window.KT && KT.photoCache && KT.photoCache[fileId]) {
        return KT.photoCache[fileId];
      }
      const token = (window.KT && KT.state) ? KT.state.sessionToken : '';
      const res = await KT.callServer('getDriveImageDataUrl', token, fileId);
      if (res && res.success && res.dataUrl) {
        if (window.KT && KT.photoCache) KT.photoCache[fileId] = res.dataUrl;
        return res.dataUrl;
      }
    } catch (e) {}
    return '';
  }

    function renderUnifiedCertificate(certType, row, bank, mem, modeOverride, resolvedPhotoUrl, existingWin) {
    const isFd = (certType === 'FD' || certType === 'FD_CERTIFICATE');
    const cfg = saveSharePrintCfg();
    const mode = modeOverride || cfg.mode || 'COLOR';
    const isBlank = mode === 'BLANK';
    const isPre = mode === 'PREPRINTED';
    const alignKey = isFd ? 'KT_FD_ALIGN_297x140_V2' : 'KT_SC_ALIGN_297x140_V2';

    let al = {
      cfTop: 32,
      cfLeft: 9,
      mainTop: 31,
      mainLeft: 6,
      rowGap: 2.6,
      fontPx: 10.5,
      showBg: !isPre && Boolean(bank.certBgUrl),
      showBankTitle: !bank.certBgUrl,
      showCertTitle: !bank.certBgUrl,
      showPhoto: true,
      showLines: !bank.certBgUrl
    };
    try {
      const savedAl = localStorage.getItem(alignKey) || localStorage.getItem(ALIGN_KEY);
      if (savedAl) al = Object.assign(al, JSON.parse(savedAl));
    } catch (e) {}
    if (isPre) {
      al.showBg = false;
      al.showBankTitle = false;
      al.showCertTitle = false;
      al.showLines = false;
      al.mainTop = num(cfg.topMm) || al.mainTop;
      al.mainLeft = num(cfg.leftMm) || al.mainLeft;
    }

    const bankName = bank.bankName || getSocietyName();
    const regNo = bank.regNo || '', bankAddr = bank.address || '', bankPhone = bank.phone || '';
    const logoUrl = bank.logoUrl || '', certBgUrl = bank.certBgUrl || '';

    const certNo = isBlank ? '' : (isFd ? (row.FDNo || row.FDAccountNo || row.CertNo || row.CertificateNo || '') : (row.CertificateNo || row.ShareTxnID || ''));
    const dt = isBlank ? '' : (row.StartDate || row.Date || row.startDate || (kt() ? kt().todayDdMmYyyy() : ''));
    const memId = isBlank ? '' : (row.MemberID || row.memberId || (mem && (mem.MemberID || mem.memberId)) || '');
    const memName = isBlank ? '' : (row.MemberName || row.memberName || (mem && (mem.MemberName || mem.memberName)) || '');
    const memMobile = isBlank ? '' : ((mem && (mem.Mobile || mem.mobile)) || row.MemberMobile || row.Mobile || '');
    const memAddr = isBlank ? '' : ([mem && (mem.Address || mem.address), mem && (mem.Village || mem.village)].filter(Boolean).join(', '));
    const photoUrl = isBlank ? '' : (resolvedPhotoUrl || (mem && (mem.PhotoUrl || mem.photoUrl)) || '');
    const nomName = isBlank ? '' : ((mem && (mem.NomineeName || mem.nomineeName)) || row.NomineeName || '');
    const nomRel = isBlank ? '' : ((mem && (mem.NomineeRelation || mem.nomineeRelation)) || row.NomineeRelation || '');
    const nomDisplay = nomName ? (nomName + (nomRel ? ' (' + nomRel + ')' : '')) : '';

    const fdPrin = row.Principal !== undefined ? row.Principal : (row.PrincipalAmount || row.principalAmount || 0);
    const fdRate = row.InterestRatePct || row.interestRatePct || 0;
    const fdTenure = row.TenureMonths || row.tenureMonths || 12;
    const fdMatAmt = row.MaturityAmount || row.maturityAmount || 0;
    const fdMatDate = row.MaturityDate || row.maturityDate || '';
    const fdType = row.InterestType || row.interestType || 'COMPOUNDED';

    const titleKn = isFd ? 'ಸ್ಥಿರ ಠೇವಣಿ ಪ್ರಮಾಣ ಪತ್ರ' : 'ಷೇರು ಪ್ರಮಾಣ ಪತ್ರ';
    const titleEn = isFd ? 'Fixed Deposit Bond / Receipt' : 'Share Certificate';
    const badgeColor = isFd ? '#0f766e' : '#9b111e';

    const wmUri = buildWatermarkSvgDataUri(bankName);
    const hasBgImg = Boolean(certBgUrl);
    const logoBox = sz => logoUrl ? '<img src="' + esc(logoUrl) + '" alt="Logo" style="width:' + sz + 'px;height:' + sz + 'px;object-fit:contain;background:#fff;border-radius:3px;padding:2px;">' : '';
    const photoHtml = '<div id="sc-photo-box" class="sc-photo-box" style="width:23mm;height:28mm;border-radius:3px;display:flex;align-items:center;justify-content:center;font-size:8px;color:#475569;overflow:hidden;flex-shrink:0;">' +
      (photoUrl ? '<img src="' + esc(photoUrl) + '" style="width:100%;height:100%;object-fit:cover;">' : 'Photo') + '</div>';

    const cfSummaryHtml = isFd
      ? '<div class="cf-row"><span class="cf-lbl">ಮೊತ್ತ (Principal):</span><span class="cf-val">' + (isBlank ? '' : esc(inr(fdPrin))) + '</span></div>' +
        '<div class="cf-row"><span class="cf-lbl">ಬಡ್ಡಿ / ಅವಧಿ:</span><span class="cf-val">' + (isBlank ? '' : esc(fdRate + '% • ' + fdTenure + 'm')) + '</span></div>' +
        '<div class="cf-row"><span class="cf-lbl">ಮುಕ್ತಾಯ ಮೊತ್ತ:</span><span class="cf-val">' + (isBlank ? '' : esc(inr(fdMatAmt))) + '</span></div>' +
        '<div class="cf-row"><span class="cf-lbl">ಮುಕ್ತಾಯ ದಿನಾಂಕ:</span><span class="cf-val">' + (isBlank ? '' : esc(fdMatDate)) + '</span></div>'
      : '<div class="cf-row"><span class="cf-lbl">ಷೇರು / ದರ:</span><span class="cf-val">' + (isBlank ? '' : esc((row.NumShares || '') + ' × ' + inr(row.FaceValue || 100))) + '</span></div>' +
        '<div class="cf-row"><span class="cf-lbl">ಮೊತ್ತ:</span><span class="cf-val">' + (isBlank ? '' : esc(inr(row.Amount || (num(row.NumShares) * num(row.FaceValue || 100))))) + '</span></div>';

    const tableHtml = isFd
      ? '<table class="sc-tbl"><thead><tr><th>FD Type</th><th>Principal Amount</th><th>Rate / Tenure</th><th>Maturity Date</th><th style="text-align:right;">Maturity Value</th></tr></thead>' +
        '<tbody><tr><td style="font-weight:700;height:7.5mm;">' + (isBlank ? '' : esc(fdType)) + '</td>' +
        '<td style="font-weight:700;">' + (isBlank ? '' : esc(inr(fdPrin))) + '</td>' +
        '<td style="font-weight:700;">' + (isBlank ? '' : esc(fdRate + '% / ' + fdTenure + 'm')) + '</td>' +
        '<td style="font-weight:700;">' + (isBlank ? '' : esc(fdMatDate)) + '</td>' +
        '<td style="font-weight:700;text-align:right;font-size:1.12em;color:#0f766e;">' + (isBlank ? '' : esc(inr(fdMatAmt))) + '</td></tr></tbody></table>'
      : '<table class="sc-tbl"><thead><tr><th style="text-align:left;">Txn Type</th><th style="text-align:center;">No. of Shares</th><th style="text-align:right;">Face Value</th><th style="text-align:right;">Amount Paid</th></tr></thead>' +
        '<tbody><tr><td style="font-weight:700;height:7.5mm;">' + (isBlank ? '' : esc(row.TxnType || 'ALLOTMENT')) + '</td>' +
        '<td style="font-weight:700;text-align:center;font-size:1.1em;">' + (isBlank ? '' : esc(row.NumShares || '')) + '</td>' +
        '<td style="font-weight:700;text-align:right;">' + (isBlank ? '' : esc(inr(row.FaceValue || 100))) + '</td>' +
        '<td style="font-weight:700;text-align:right;font-size:1.15em;color:#15803d;">' + (isBlank ? '' : esc(inr(row.Amount || (num(row.NumShares) * num(row.FaceValue || 100))))) + '</td></tr></tbody></table>';

    const toolbarHtml =
      '<div class="adj-grp"><b>CF Top</b><input id="al-cf-top" type="number" step="0.5" value="' + al.cfTop + '"><b>Left</b><input id="al-cf-left" type="number" step="0.5" value="' + al.cfLeft + '"></div>' +
      '<div class="adj-grp"><b>Main Top</b><input id="al-m-top" type="number" step="0.5" value="' + al.mainTop + '"><b>Left</b><input id="al-m-left" type="number" step="0.5" value="' + al.mainLeft + '"></div>' +
      '<div class="adj-grp"><b>Gap</b><input id="al-gap" type="number" step="0.2" value="' + al.rowGap + '"><b>Font</b><input id="al-font" type="number" step="0.5" value="' + al.fontPx + '"></div>' +
      '<label class="adj-chk"><input type="checkbox" id="tg-bg"' + (al.showBg ? ' checked' : '') + '> BG</label>' +
      '<label class="adj-chk"><input type="checkbox" id="tg-bank-title"' + (al.showBankTitle ? ' checked' : '') + '> Bank Title</label>' +
      '<label class="adj-chk"><input type="checkbox" id="tg-cert-title"' + (al.showCertTitle ? ' checked' : '') + '> Cert Title</label>' +
      '<label class="adj-chk"><input type="checkbox" id="tg-photo"' + (al.showPhoto ? ' checked' : '') + '> Photo</label>' +
      '<label class="adj-chk"><input type="checkbox" id="tg-lines"' + (al.showLines ? ' checked' : '') + '> Lines</label>' +
      '<button type="button" class="pbtn ok" id="al-btn-save">Save Alignment</button>';

    const sheetCss =
      '<style>' +
      '.adj-chk{display:inline-flex;align-items:center;gap:4px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:6px;padding:3px 7px;cursor:pointer;font-weight:700;color:#0f172a;}' +
      '.sc-sheet{width:297mm;height:140mm;margin:0 auto;display:flex;position:relative;overflow:hidden;border:1px solid ' + (isPre ? 'transparent' : '#94a3b8') + ';background-color:#ffffff;background-image:url("' + wmUri + '");background-repeat:repeat;background-size:220px 110px;}' +
      '.sc-bg-img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;z-index:0;pointer-events:none;}' +
      '.sc-cf,.sc-main{position:relative;z-index:1;height:100%;}' +
      '.sc-cf{width:84mm;border-right:1.5px dashed rgba(100,116,139,0.35);}.sc-main{width:213mm;}' +
      '.sc-cf-data{position:absolute;right:4mm;}.sc-main-data{position:absolute;right:8mm;}' +
      '.sc-hdr-band{background:#0267c1;color:#fff;border-radius:3px;padding:5px 8px;display:flex;align-items:center;gap:6px;}' +
      '.sc-badge{background:' + badgeColor + ';color:#fff;border-radius:6px;padding:6px 14px;text-align:center;line-height:1.25;}' +
      '.cf-row,.mc-row{display:flex;align-items:flex-end;gap:4px;}.cf-lbl,.mc-lbl{font-weight:700;white-space:nowrap;color:#0f172a;}' +
      '.cf-val,.mc-val{flex:1;font-weight:700;color:#0f172a;min-height:4mm;padding:0 2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
      '.sc-tbl{width:100%;border-collapse:collapse;margin-top:3mm;}.sc-tbl th,.sc-tbl td{padding:3.5px 6px;}' +
      '.sc-sheet.hide-bg .sc-bg-img{display:none !important;}' +
      '.sc-sheet.hide-bank-title .sc-bank-hdr{visibility:hidden !important;}' +
      '.sc-sheet.hide-cert-title .sc-cert-badge{visibility:hidden !important;}' +
      '.sc-sheet.hide-photo .sc-photo-box{display:none !important;}' +
      '.sc-sheet.show-lines .cf-val,.sc-sheet.show-lines .mc-val{border-bottom:1px dotted #475569;}' +
      '.sc-sheet.show-lines .sc-tbl{background:rgba(255,255,255,0.88);}.sc-sheet.show-lines .sc-tbl th,.sc-sheet.show-lines .sc-tbl td{border:1px solid #475569;}' +
      '.sc-sheet.show-lines .sc-tbl th{background:#dbeafe;color:#1e3a8a;}' +
      '.sc-sheet.show-lines #sc-photo-box{border:1px solid #1e3a8a;background:rgba(255,255,255,0.92);}' +
      '.sc-sheet.hide-lines .sc-tbl{background:rgba(255,255,255,0.65);}.sc-sheet.hide-lines .sc-tbl th,.sc-sheet.hide-lines .sc-tbl td{border:1px solid transparent;}' +
      '.sc-sheet.hide-lines #sc-photo-box{border:1px solid transparent;background:transparent;}' +
      '</style>';

    const sheetHtml =
      sheetCss +
      '<div id="sc-sheet" class="sc-sheet">' +
        (hasBgImg ? '<img class="sc-bg-img" src="' + esc(certBgUrl) + '" alt="">' : '') +
        '<div class="sc-cf">' +
          '<div class="sc-bank-hdr" style="padding:5mm 4mm 0 8mm;"><div class="sc-hdr-band">' + logoBox(28) + '<div style="flex:1;min-width:0;"><div style="font-size:10.5px;font-weight:700;color:#fef08a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(bankName) + '</div><div style="font-size:7px;line-height:1.25;color:#e0f2fe;">' + esc(bankAddr) + (bankPhone ? ' • ' + esc(bankPhone) : '') + '</div></div></div></div>' +
          '<div id="sc-cf-data" class="sc-cf-data">' +
            '<div class="cf-row"><span class="cf-lbl">ನಂ:</span><span class="cf-val">' + esc(certNo) + '</span></div>' +
            '<div class="cf-row"><span class="cf-lbl">ದಿನಾಂಕ:</span><span class="cf-val">' + esc(dt) + '</span></div>' +
            '<div class="cf-row"><span class="cf-lbl">Member ID:</span><span class="cf-val">' + esc(memId) + '</span></div>' +
            '<div class="cf-row"><span class="cf-lbl">ಹೆಸರು:</span><span class="cf-val">' + esc(memName) + '</span></div>' +
            cfSummaryHtml +
            '<div class="cf-row"><span class="cf-lbl">ನಾಮಿನಿ:</span><span class="cf-val">' + esc(nomDisplay) + '</span></div>' +
          '</div>' +
          '<div class="sc-bank-hdr" style="position:absolute;bottom:5mm;left:8mm;right:4mm;border-top:1px solid #334155;padding-top:1.5mm;text-align:center;font-size:9.5px;font-weight:700;">ಮುಖ್ಯ ಕಾರ್ಯನಿರ್ವಾಹಕರು</div>' +
        '</div>' +
        '<div class="sc-main">' +
          '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:6mm;padding:5mm 7mm 0 6mm;">' +
            '<div class="sc-hdr-band sc-bank-hdr" style="flex:1;max-width:128mm;padding:6px 10px;">' + logoBox(40) + '<div style="flex:1;min-width:0;"><div style="font-size:15px;font-weight:700;color:#fef08a;line-height:1.2;">' + esc(bankName) + '</div><div style="font-size:8px;color:#e0f2fe;line-height:1.3;margin-top:2px;">' + esc(bankAddr) + (regNo ? ' | Reg: ' + esc(regNo) : '') + (bankPhone ? ' | Ph: ' + esc(bankPhone) : '') + '</div></div></div>' +
            '<div class="sc-badge sc-cert-badge"><div style="font-size:13px;font-weight:700;">' + esc(titleKn) + '</div><div style="font-size:9.5px;color:#fde68a;font-weight:700;">' + esc(titleEn) + '</div></div>' +
          '</div>' +
          '<div id="sc-main-data" class="sc-main-data">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:5mm;"><div style="flex:1;">' +
              '<div class="mc-row"><span class="mc-lbl">ನಂ:</span><span class="mc-val" style="flex:0 0 38mm;">' + esc(certNo) + '</span><span class="mc-lbl">ದಿನಾಂಕ:</span><span class="mc-val" style="flex:0 0 28mm;text-align:center;">' + esc(dt) + '</span></div>' +
              '<div class="mc-row"><span class="mc-lbl">Member Name / ಹೆಸರು:</span><span class="mc-val" style="font-size:1.12em;">' + esc(memName) + '</span></div>' +
              '<div class="mc-row"><span class="mc-lbl">Member ID:</span><span class="mc-val" style="flex:0 0 38mm;">' + esc(memId) + '</span><span class="mc-lbl">Mobile:</span><span class="mc-val">' + esc(memMobile) + '</span></div>' +
              '<div class="mc-row"><span class="mc-lbl">Address / ವಿಳಾಸ:</span><span class="mc-val">' + esc(memAddr) + '</span></div>' +
              '<div class="mc-row"><span class="mc-lbl">Nominee / ನಾಮಿನಿ:</span><span class="mc-val">' + esc(nomDisplay) + '</span></div>' +
            '</div>' + photoHtml + '</div>' + tableHtml +
          '</div>' +
          '<div class="sc-bank-hdr" style="position:absolute;bottom:5mm;right:7mm;width:52mm;border-top:1px solid #334155;padding-top:1.5mm;text-align:center;font-size:9.5px;font-weight:700;">ಮುಖ್ಯ ಕಾರ್ಯನಿರ್ವಾಹಕರು</div>' +
        '</div>' +
      '</div>';

    const alignScript =
      'function applyAl(){' +
        'var cfTop=+document.getElementById("al-cf-top").value||0;' +
        'var cfLeft=+document.getElementById("al-cf-left").value||0;' +
        'var mTop=+document.getElementById("al-m-top").value||0;' +
        'var mLeft=+document.getElementById("al-m-left").value||0;' +
        'var gap=+document.getElementById("al-gap").value||0;' +
        'var fp=+document.getElementById("al-font").value||10;' +
        'var showBg=document.getElementById("tg-bg").checked;' +
        'var showBT=document.getElementById("tg-bank-title").checked;' +
        'var showCT=document.getElementById("tg-cert-title").checked;' +
        'var showPh=document.getElementById("tg-photo").checked;' +
        'var showLn=document.getElementById("tg-lines").checked;' +
        'var sh=document.getElementById("sc-sheet");' +
        'sh.classList.toggle("hide-bg",!showBg);' +
        'sh.classList.toggle("hide-bank-title",!showBT);' +
        'sh.classList.toggle("hide-cert-title",!showCT);' +
        'sh.classList.toggle("hide-photo",!showPh);' +
        'sh.classList.toggle("show-lines",showLn);' +
        'sh.classList.toggle("hide-lines",!showLn);' +
        'var cfd=document.getElementById("sc-cf-data");' +
        'cfd.style.top=cfTop+"mm";cfd.style.left=cfLeft+"mm";cfd.style.fontSize=(fp-1)+"px";' +
        'var md=document.getElementById("sc-main-data");' +
        'md.style.top=mTop+"mm";md.style.left=mLeft+"mm";md.style.fontSize=fp+"px";' +
        'document.querySelectorAll(".cf-row,.mc-row").forEach(function(r){r.style.marginBottom=gap+"mm";});' +
      '}' +
      '["al-cf-top","al-cf-left","al-m-top","al-m-left","al-gap","al-font","tg-bg","tg-bank-title","tg-cert-title","tg-photo","tg-lines"].forEach(function(id){' +
        'var el=document.getElementById(id);if(el){el.addEventListener("input",applyAl);el.addEventListener("change",applyAl);}' +
      '});' +
      'document.getElementById("al-btn-save").addEventListener("click",function(){' +
        'var data={' +
          'cfTop:+document.getElementById("al-cf-top").value||0,' +
          'cfLeft:+document.getElementById("al-cf-left").value||0,' +
          'mainTop:+document.getElementById("al-m-top").value||0,' +
          'mainLeft:+document.getElementById("al-m-left").value||0,' +
          'rowGap:+document.getElementById("al-gap").value||0,' +
          'fontPx:+document.getElementById("al-font").value||10,' +
          'showBg:document.getElementById("tg-bg").checked,' +
          'showBankTitle:document.getElementById("tg-bank-title").checked,' +
          'showCertTitle:document.getElementById("tg-cert-title").checked,' +
          'showPhoto:document.getElementById("tg-photo").checked,' +
          'showLines:document.getElementById("tg-lines").checked' +
        '};' +
        'try{window.opener.localStorage.setItem("' + alignKey + '",JSON.stringify(data));localStorage.setItem("' + alignKey + '",JSON.stringify(data));}catch(e){}' +
        'var b=document.getElementById("al-btn-save");b.textContent="Saved!";setTimeout(function(){b.textContent="Save Alignment";},1500);' +
      '});applyAl();';

  openPrintWindow(titleEn + ' ' + certNo, sheetHtml, '@page{size:297mm 140mm;margin:0;}', toolbarHtml, alignScript, existingWin);
    
  }

function openLoadingPopup_(title) {
    const win = window.open('', '_blank', 'width=1280,height=720');
    if (!win) { showMsg('Popup blocked! Allow popups in browser to print PDF.', 'danger'); return null; }
    win.document.open();
    win.document.write('<!DOCTYPE html><html><head><title>' + esc(title) + '</title></head><body style="font-family:Arial,sans-serif;display:flex;align-items:center;justify-content:center;height:90vh;color:#334155;background:#f8fafc;"><h3>Loading ' + esc(title) + '...</h3></body></html>');
    win.document.close();
    return win;
  }

  function printShareCertificate(row, modeOverride) {
    const mode = modeOverride || 'COLOR';
    if (mode !== 'BLANK' && !row) { showMsg('Select a share row to print.', 'danger'); return; }
    const win = openLoadingPopup_('Share Certificate');
    if (!win) return;
    fetchBankProfileAndMember(mode !== 'BLANK' && row ? row.MemberID : '')
      .then(async ({ bank, member }) => {
        const photoUrl = (mode !== 'BLANK' && member) ? await resolveCertPhotoDataUrl_(member) : '';
        renderUnifiedCertificate('SHARE', row || {}, bank, member, mode, photoUrl, win);
      });
  }

  function printFdBond(row, modeOverride) {
    const mode = modeOverride || 'COLOR';
    if (mode !== 'BLANK' && !row) { showMsg('Select an FD account to print.', 'danger'); return; }
    const win = openLoadingPopup_('FD Bond');
    if (!win) return;
    fetchBankProfileAndMember(mode !== 'BLANK' && row ? (row.MemberID || row.memberId) : '')
      .then(async ({ bank, member }) => {
        const photoUrl = (mode !== 'BLANK' && member) ? await resolveCertPhotoDataUrl_(member) : '';
        renderUnifiedCertificate('FD', row || {}, bank, member, mode, photoUrl, win);
      });
  }

  window.ktOpenCertificateModal = function(docType, doc) {
    const bp = (doc && doc.sharedBankProfile) || (kt() && kt().state.bankProfile) || { bankName: getSocietyName() };
    renderUnifiedCertificate(docType, doc || {}, bp, null, 'COLOR', '');
  };
  /* ============================================================================
   * SECTION 12.3: CORE BANKING SHELL & SUB-TABS
   * ============================================================================ */

  function injectBankingShell() {
    const KT = kt(); if (!KT) return;
    const nav = $('spa-nav');
    if (nav && !$('nav-btn-banking')) {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.id = 'nav-btn-banking'; btn.className = 'spa-nav-btn'; btn.setAttribute('data-tab', 'banking');
      btn.innerHTML = '<span class="nav-ico">🏧</span><span data-i18n="navBanking">Banking</span>';
      const refBtn = $('nav-btn-settings');
      if (refBtn && refBtn.parentNode === nav) nav.insertBefore(btn, refBtn); else nav.appendChild(btn);
      btn.addEventListener('click', () => KT.switchTab('banking'));
    }

    const host = $('tab-banking');
    if (!host || host.dataset.bkBuilt === '1') return;
    host.dataset.bkBuilt = '1';
    const shCfg = loadSharePrintCfg();

    host.innerHTML =
      '<div class="page-title-bar"><div><h2 class="page-title">Core Banking</h2><p class="page-subtitle">SB • RD • FD • Shares • Transfers • Loan EMI • Banks • Pool • Daybook</p></div>' +
      '<button type="button" id="bk-btn-refresh" class="icon-refresh-btn" title="Refresh">↻</button></div>' +
      '<div id="bk-alert" class="kt-alert d-none"></div>' +
      '<div class="kpi-grid">' +
        '<div class="kpi-box blue-kpi"><div class="kpi-label">SB Balance</div><div class="kpi-val" id="bk-kpi-sb">₹0</div></div>' +
        '<div class="kpi-box green-kpi"><div class="kpi-label">RD Deposited</div><div class="kpi-val" id="bk-kpi-rd">₹0</div></div>' +
        '<div class="kpi-box teal-kpi"><div class="kpi-label">FD Principal</div><div class="kpi-val" id="bk-kpi-fd">₹0</div></div>' +
        '<div class="kpi-box purple-kpi"><div class="kpi-label">Share Capital</div><div class="kpi-val" id="bk-kpi-sh">₹0</div></div>' +
      '</div>' +
      '<div class="filter-strip" id="bk-subtabs">' +
        '<button type="button" class="filter-pill active" data-bkt="sb">SB</button>' +
        '<button type="button" class="filter-pill" data-bkt="rd">RD</button>' +
        '<button type="button" class="filter-pill" data-bkt="fd">FD Bonds</button>' +
        '<button type="button" class="filter-pill" data-bkt="shares">Shares</button>' +
        '<button type="button" class="filter-pill" data-bkt="transfer">Transfers</button>' +
        '<button type="button" class="filter-pill" data-bkt="emi">Loan EMI</button>' +
        '<button type="button" class="filter-pill" data-bkt="banks">Banks/Cheques</button>' +
        '<button type="button" class="filter-pill" data-bkt="pool">Panchayath Pool</button>' +
        '<button type="button" class="filter-pill" data-bkt="daybook">Daybook</button>' +
      '</div>' +

      // SB PANEL
      '<div id="bk-panel-sb" class="bk-panel">' +
        '<div class="grid-2">' +
          '<div class="kt-card"><h4 class="mb-2">Open SB Account</h4><form id="bk-form-sb-open">' +
            '<div class="form-group"><label class="form-label-lg">Member</label><select id="bk-sb-mem" class="input-touch" required></select></div>' +
            '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Opening Deposit (₹)</label><input id="bk-sb-open-amt" type="number" min="0" step="0.01" class="input-touch" value="100"></div>' +
            '<div class="form-group"><label class="form-label-lg">Interest %</label><input id="bk-sb-rate" type="number" min="0" step="0.1" class="input-touch" value="4"></div></div>' +
            '<button type="submit" id="bk-btn-sb-open" class="btn-kt-primary">Open SB Account</button></form></div>' +
          '<div class="kt-card"><h4 class="mb-2">SB Deposit / Withdrawal</h4><form id="bk-form-sb-txn">' +
            '<div class="form-group"><label class="form-label-lg">SB Account</label><select id="bk-sb-acc" class="input-touch" required></select></div>' +
            '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Type</label><select id="bk-sb-type" class="input-touch"><option value="DEPOSIT">DEPOSIT</option><option value="WITHDRAWAL">WITHDRAWAL</option></select></div>' +
            '<div class="form-group"><label class="form-label-lg">Mode</label><select id="bk-sb-mode" class="input-touch"><option value="CASH">CASH</option><option value="UPI">UPI</option></select></div></div>' +
            '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Amount (₹)</label><input id="bk-sb-amt" type="number" min="1" step="0.01" class="input-touch" required></div>' +
            '<div class="form-group"><label class="form-label-lg">Ref</label><input id="bk-sb-ref" class="input-touch"></div></div>' +
            '<button type="submit" id="bk-btn-sb-txn" class="btn-kt-success">Save SB Entry</button></form></div>' +
        '</div>' +
        '<div class="kt-card mt-2" style="background:var(--kt-teal-soft);"><div class="flex-between"><div><strong>Member Passbook Login PIN (Read-Only Portal)</strong><div class="item-sub">Set 4-digit PIN for Member Passbook view</div></div><div class="flex-wrap"><input id="bk-mp-mid" class="input-touch" style="width:140px;" placeholder="Member ID"><input id="bk-mp-newpin" maxlength="4" class="input-touch" style="width:90px;" placeholder="PIN"><button type="button" id="bk-mp-btn-setpin" class="btn-kt-success btn-sm-kt">Set PIN</button></div></div></div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">SB Accounts</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>Account</th><th>Member</th><th>Village</th><th class="text-right">Balance</th><th>Status</th></tr></thead><tbody id="bk-sb-tbody"></tbody></table></div></div>' +
      '</div>' +

      // RD PANEL
      '<div id="bk-panel-rd" class="bk-panel d-none">' +
        '<div class="grid-2">' +
          '<div class="kt-card"><h4 class="mb-2">Open RD Account</h4><form id="bk-form-rd-open">' +
            '<div class="form-group"><label class="form-label-lg">Member</label><select id="bk-rd-mem" class="input-touch" required></select></div>' +
            '<div class="grid-3"><div class="form-group"><label class="form-label-lg">Monthly (₹)</label><input id="bk-rd-monthly" type="number" min="100" class="input-touch" value="500" required></div>' +
            '<div class="form-group"><label class="form-label-lg">Months</label><input id="bk-rd-months" type="number" min="3" max="120" class="input-touch" value="12" required></div>' +
            '<div class="form-group"><label class="form-label-lg">Rate %</label><input id="bk-rd-rate" type="number" min="0" step="0.1" class="input-touch" value="7"></div></div>' +
            '<div class="item-sub mb-2" id="bk-rd-est">Est. Maturity: ₹6,228</div><button type="submit" id="bk-btn-rd-open" class="btn-kt-primary">Open RD Account</button></form></div>' +
          '<div class="kt-card"><h4 class="mb-2">RD Installment Entry</h4><form id="bk-form-rd-txn">' +
            '<div class="form-group"><label class="form-label-lg">RD Account</label><select id="bk-rd-acc" class="input-touch" required></select></div>' +
            '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Amount (₹)</label><input id="bk-rd-amt" type="number" min="1" step="0.01" class="input-touch" required></div>' +
            '<div class="form-group"><label class="form-label-lg">Mode</label><select id="bk-rd-mode" class="input-touch"><option value="CASH">CASH</option><option value="UPI">UPI</option></select></div></div>' +
            '<button type="submit" id="bk-btn-rd-txn" class="btn-kt-success">Collect RD Installment</button></form></div>' +
        '</div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">RD Accounts</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>RD No</th><th>Member</th><th>Monthly</th><th>Paid</th><th class="text-right">Deposited</th><th class="text-right">Maturity</th><th>Status</th></tr></thead><tbody id="bk-rd-tbody"></tbody></table></div></div>' +
      '</div>' +

      // FD PANEL (NEW — Uses Shared 297×140mm Certificate BG!)
      '<div id="bk-panel-fd" class="bk-panel d-none">' +
        '<div class="kt-card"><h4 class="mb-2">Open Fixed Deposit (FD) Account</h4><form id="bk-form-fd-open">' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Member</label><select id="bk-fd-mem" class="input-touch" required></select></div>' +
          '<div class="form-group"><label class="form-label-lg">Interest Type</label><select id="bk-fd-type" class="input-touch"><option value="COMPOUND">Quarterly Compounded</option><option value="SIMPLE">Simple Interest</option></select></div></div>' +
          '<div class="grid-4"><div class="form-group"><label class="form-label-lg">Principal (₹)</label><input id="bk-fd-prin" type="number" min="500" class="input-touch" value="10000" required></div>' +
          '<div class="form-group"><label class="form-label-lg">Rate (%)</label><input id="bk-fd-rate" type="number" min="1" step="0.1" class="input-touch" value="8.5" required></div>' +
          '<div class="form-group"><label class="form-label-lg">Tenure (Months)</label><input id="bk-fd-months" type="number" min="1" max="120" class="input-touch" value="12" required></div>' +
          '<div class="form-group"><label class="form-label-lg">Mode</label><select id="bk-fd-mode" class="input-touch"><option value="CASH">CASH</option><option value="UPI">UPI</option></select></div></div>' +
          '<div class="preview-box mb-2"><div class="preview-row"><span>Estimated Maturity Value</span><strong id="bk-fd-est" class="text-success">₹10,877</strong></div></div>' +
          '<div class="flex-wrap"><button type="submit" id="bk-btn-fd-open" class="btn-kt-primary btn-auto">Open FD Account</button><button type="button" id="bk-btn-fd-blank" class="btn-outline-kt btn-auto">01_Blank FD Bond</button></div>' +
        '</form></div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">FD Accounts (Shared 297×140mm Bond Print)</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>FD No</th><th>Member</th><th class="text-right">Principal</th><th>Rate/Tenure</th><th class="text-right">Maturity</th><th>Status</th><th>Actions</th></tr></thead><tbody id="bk-fd-tbody"></tbody></table></div></div>' +
      '</div>' +

      // SHARES PANEL
      '<div id="bk-panel-shares" class="bk-panel d-none">' +
        '<div class="kt-card"><h4 class="mb-2">Shares Entry (Allotment / Add / Refund)</h4><form id="bk-form-share">' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Member</label><select id="bk-sh-mem" class="input-touch" required></select></div>' +
          '<div class="form-group"><label class="form-label-lg">Type</label><select id="bk-sh-type" class="input-touch"><option value="ALLOTMENT">ALLOTMENT</option><option value="ADDITIONAL">ADDITIONAL</option><option value="REFUND">REFUND</option></select></div></div>' +
          '<div class="grid-3"><div class="form-group"><label class="form-label-lg">No. of Shares</label><input id="bk-sh-qty" type="number" min="1" class="input-touch" value="1" required></div>' +
          '<div class="form-group"><label class="form-label-lg">Face Value (₹)</label><input id="bk-sh-fv" type="number" min="1" class="input-touch" value="100" required></div>' +
          '<div class="form-group"><label class="form-label-lg">Mode</label><select id="bk-sh-mode" class="input-touch"><option value="CASH">CASH</option><option value="UPI">UPI</option></select></div></div>' +
          '<button type="submit" id="bk-btn-share" class="btn-kt-primary">Save Share Entry</button></form></div>' +
        '<div class="kt-card mt-2"><div class="flex-between mb-2"><h4 class="m-0">Recent Share Ledger</h4><button type="button" id="bk-btn-sh-blank" class="btn-outline-kt btn-sm-kt">01_Blank Share Cert</button></div><div class="table-wrap"><table class="kt-table"><thead><tr><th>Date</th><th>Member</th><th>Type</th><th>Qty</th><th class="text-right">Amount</th><th>Certificate</th></tr></thead><tbody id="bk-sh-tbody"></tbody></table></div></div>' +
      '</div>' +

      // TRANSFERS PANEL
      '<div id="bk-panel-transfer" class="bk-panel d-none">' +
        '<div class="kt-card"><h4 class="mb-2">Inter-Account Transfer</h4><form id="bk-form-trf">' +
          '<div class="form-group"><label class="form-label-lg">Transfer Type</label><select id="bk-trf-type" class="input-touch"><option value="PIGMY_TO_SB">Pigmy → SB</option><option value="SB_TO_LOAN">SB → Loan EMI</option><option value="RD_TO_LOAN">RD → Loan EMI</option><option value="RD_TO_SB">RD → SB</option><option value="PIGMY_TO_LOAN">Pigmy → Loan EMI</option><option value="SB_TO_SB">SB → SB</option></select></div>' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg" id="bk-trf-from-lbl">From</label><select id="bk-trf-from" class="input-touch" required></select></div><div class="form-group"><label class="form-label-lg" id="bk-trf-to-lbl">To</label><select id="bk-trf-to" class="input-touch" required></select></div></div>' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Amount (₹)</label><input id="bk-trf-amt" type="number" min="1" step="0.01" class="input-touch" required></div><div class="form-group"><label class="form-label-lg">Remarks</label><input id="bk-trf-rem" class="input-touch"></div></div>' +
          '<button type="submit" id="bk-btn-trf" class="btn-kt-success">Execute Transfer</button></form></div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">Recent Transfers</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>Date</th><th>ID</th><th>Type</th><th>From → To</th><th class="text-right">Amount</th></tr></thead><tbody id="bk-trf-tbody"></tbody></table></div></div>' +
      '</div>' +

      // LOAN EMI PANEL
      '<div id="bk-panel-emi" class="bk-panel d-none">' +
        '<div class="kt-card"><h4 class="mb-2">Loan EMI Recovery</h4><form id="bk-form-emi">' +
          '<div class="form-group"><label class="form-label-lg">Active Loan</label><select id="bk-emi-loan" class="input-touch" required></select></div>' +
          '<div class="grid-3"><div class="form-group"><label class="form-label-lg">Principal (₹)</label><input id="bk-emi-prin" type="number" min="0" step="0.01" class="input-touch" value="0"></div><div class="form-group"><label class="form-label-lg">Interest (₹)</label><input id="bk-emi-int" type="number" min="0" step="0.01" class="input-touch" value="0"></div><div class="form-group"><label class="form-label-lg">Penalty (₹)</label><input id="bk-emi-pen" type="number" min="0" step="0.01" class="input-touch" value="0"></div></div>' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Mode</label><select id="bk-emi-mode" class="input-touch"><option value="CASH">CASH</option><option value="UPI">UPI</option></select></div><div class="form-group"><label class="form-label-lg">Ref</label><input id="bk-emi-ref" class="input-touch"></div></div>' +
          '<div class="flex-wrap"><button type="submit" id="bk-btn-emi" class="btn-kt-success btn-auto">Record Loan EMI</button><button type="button" id="bk-btn-ln-stmt" class="btn-kt-primary btn-auto">View Loan Statement</button></div></form></div>' +
        '<div id="bk-ln-stmt-wrap" class="kt-card mt-2 d-none"><div class="flex-between mb-2"><h4 class="m-0" id="bk-ln-stmt-title">Loan Statement</h4><button type="button" id="bk-btn-ln-wa" class="btn-whatsapp btn-sm-kt">WhatsApp</button></div><div id="bk-ln-stmt-body"></div></div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">Recent Repayments</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>Date</th><th>Loan</th><th>Member</th><th class="text-right">Paid</th><th class="text-right">Bal After</th><th>Mode</th></tr></thead><tbody id="bk-emi-tbody"></tbody></table></div></div>' +
      '</div>' +

      // BANKS / CHEQUES PANEL
      '<div id="bk-panel-banks" class="bk-panel d-none">' +
        '<div class="grid-2"><div class="kt-card"><h4 class="mb-2">Add External Bank (BDCC/SBI/KVG)</h4><form id="bk-form-extbank">' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Bank Name</label><input id="bk-eb-name" class="input-touch" required></div><div class="form-group"><label class="form-label-lg">Branch</label><input id="bk-eb-branch" class="input-touch"></div></div>' +
          '<div class="grid-3"><div class="form-group"><label class="form-label-lg">Account No</label><input id="bk-eb-acc" class="input-touch" required></div><div class="form-group"><label class="form-label-lg">IFSC</label><input id="bk-eb-ifsc" class="input-touch"></div><div class="form-group"><label class="form-label-lg">Opening Bal</label><input id="bk-eb-bal" type="number" class="input-touch" value="0"></div></div>' +
          '<button type="submit" id="bk-btn-eb-save" class="btn-kt-primary">Save Bank</button></form></div>' +
        '<div class="kt-card"><h4 class="mb-2">Deposit / Withdrawal / Cheque</h4><form id="bk-form-exttxn">' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Bank</label><select id="bk-et-bank" class="input-touch" required></select></div><div class="form-group"><label class="form-label-lg">Type</label><select id="bk-et-type" class="input-touch"><option value="CASH_DEPOSIT">CASH DEPOSIT</option><option value="WITHDRAWAL">WITHDRAWAL</option><option value="CHEQUE_ISSUED">CHEQUE ISSUED</option><option value="INTEREST">INTEREST</option><option value="CHARGES">CHARGES</option></select></div></div>' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Amount</label><input id="bk-et-amt" type="number" min="1" class="input-touch" required></div><div class="form-group"><label class="form-label-lg">Cheque No</label><input id="bk-et-chq" class="input-touch"></div></div>' +
          '<div class="grid-2"><div class="form-group"><label class="form-label-lg">Party</label><input id="bk-et-payee" class="input-touch"></div><div class="form-group"><label class="form-label-lg">Purpose</label><input id="bk-et-purpose" class="input-touch"></div></div>' +
          '<button type="submit" id="bk-btn-et-save" class="btn-kt-success">Record Entry</button></form></div></div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">External Banks</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>Bank</th><th>Branch</th><th>Account No</th><th>IFSC</th><th class="text-right">Balance</th></tr></thead><tbody id="bk-eb-tbody"></tbody></table></div></div>' +
      '</div>' +

      // PANCHAYATH POOL PANEL (3-Tier Cash Pooling)
      '<div id="bk-panel-pool" class="bk-panel d-none">' +
        '<div class="kt-card"><div class="flex-between mb-2"><h4 class="m-0">Panchayath Cash Pooling (Village → Hub → Taluk)</h4><button type="button" id="bk-btn-pool-load" class="btn-outline-kt btn-sm-kt">Load Pool Status</button></div>' +
        '<div id="bk-pool-body" class="text-muted">Click Load Pool Status to view pending handovers.</div></div>' +
      '</div>' +

      // DAYBOOK PANEL (incl. FD & Denomination Counter)
      '<div id="bk-panel-daybook" class="bk-panel d-none">' +
        '<div class="kt-card"><div class="flex-between mb-2"><h4 class="m-0">Daybook / Cash Book</h4><div class="flex-wrap"><input id="bk-db-date" class="input-touch" style="width:130px;" value="' + esc(KT.todayDdMmYyyy()) + '"><button type="button" id="bk-btn-db-load" class="btn-kt-primary btn-sm-kt">Load</button></div></div>' +
          '<div id="bk-db-surplus" class="kt-alert kt-alert-warning d-none mb-2"></div><div id="bk-db-body" class="grid-2"></div></div>' +
        '<div class="kt-card mt-2"><h4 class="mb-2">Cash Denomination Counter</h4><div class="table-wrap"><table class="kt-table"><thead><tr><th>Note</th><th>Count</th><th class="text-right">Total</th></tr></thead><tbody>' +
          [500, 200, 100, 50, 20, 10].map(d => '<tr><td><strong>₹' + d + '</strong></td><td><input type="number" min="0" class="input-touch bk-denom-inp" data-d="' + d + '" style="max-width:110px;" value="0"></td><td class="text-right fw-bold" id="bk-denom-t-' + d + '">₹0</td></tr>').join('') +
          '<tr><td><strong>Coins</strong></td><td><input type="number" min="0" class="input-touch bk-denom-inp" data-d="1" style="max-width:110px;" value="0"></td><td class="text-right fw-bold" id="bk-denom-t-1">₹0</td></tr></tbody></table></div>' +
          '<div class="flex-between mt-2"><div>Physical: <strong id="bk-denom-grand">₹0</strong></div><div>Daybook: <strong id="bk-denom-sys">₹0</strong></div><div id="bk-denom-diff" class="fw-bold text-success">Matched</div></div></div>' +
      '</div>';

    bindBankingEvents();
  }

  /* ============================================================================
   * SECTION 12.4: OVERVIEW RENDERER, FD CALCULATOR & DENOMINATION COUNTER
   * ============================================================================ */

  function setSubTab(name) {
    document.querySelectorAll('#bk-subtabs .filter-pill').forEach(b => b.classList.toggle('active', b.getAttribute('data-bkt') === name));
    document.querySelectorAll('#tab-banking .bk-panel').forEach(p => p.classList.toggle('d-none', p.id !== 'bk-panel-' + name));
    if (name === 'daybook') loadDaybook();
    if (name === 'pool') loadPoolStatus();
  }

  function updateRdEstimate() {
    if (!$('bk-rd-monthly') || !$('bk-rd-est')) return;
    const P = num($('bk-rd-monthly').value), n = parseInt($('bk-rd-months').value, 10) || 12, r = num($('bk-rd-rate').value) / 100;
    const mat = P * n + P * (n * (n + 1) / 2) * (r / 12);
    $('bk-rd-est').textContent = 'Est. Maturity: ' + inr(mat) + ' (Deposit: ' + inr(P * n) + ')';
  }

  function updateFdEstimate() {
    if (!$('bk-fd-prin') || !$('bk-fd-est')) return;
    const P = num($('bk-fd-prin').value), r = num($('bk-fd-rate').value) / 100, m = parseInt($('bk-fd-months').value, 10) || 12, t = m / 12;
    const type = $('bk-fd-type') ? $('bk-fd-type').value : 'COMPOUND';
    const mat = type === 'SIMPLE' ? P * (1 + r * t) : P * Math.pow(1 + r / 4, 4 * t);
    $('bk-fd-est').textContent = inr(mat);
  }

  function recalcDenoms() {
    let grand = 0;
    document.querySelectorAll('.bk-denom-inp').forEach(inp => {
      const d = num(inp.getAttribute('data-d')), tot = d * Math.max(0, Math.floor(num(inp.value)));
      grand += tot; if ($('bk-denom-t-' + d)) $('bk-denom-t-' + d).textContent = inr(tot);
    });
    if ($('bk-denom-grand')) $('bk-denom-grand').textContent = inr(grand);
    if ($('bk-denom-sys')) $('bk-denom-sys').textContent = inr(lastDaybookNetCash);
    const diffEl = $('bk-denom-diff');
    if (diffEl) {
      const diff = Math.round((grand - lastDaybookNetCash) * 100) / 100;
      diffEl.className = 'fw-bold ' + (Math.abs(diff) < 0.01 ? 'text-success' : (diff > 0 ? 'text-primary' : 'text-danger'));
      diffEl.textContent = Math.abs(diff) < 0.01 ? 'Matched ✓' : ('Diff: ' + (diff > 0 ? '+' : '') + inr(diff));
    }
  }

  function renderTransferDropdowns() {
    const d = bkCache.data; if (!d || !$('bk-trf-type')) return;
    const type = $('bk-trf-type').value;
    const memOpts = (d.members || []).map(m => '<option value="' + esc(m.memberId) + '">' + esc(m.memberName + ' (' + inr(m.pigmyBalance) + ')') + '</option>').join('');
    const sbOpts = (d.sbAccounts || []).map(a => '<option value="' + esc(a.SBAccountNo) + '">' + esc(a.SBAccountNo + ' — ' + a.MemberName + ' (' + inr(a.CurrentBalance) + ')') + '</option>').join('');
    const rdOpts = (d.rdAccounts || []).map(a => '<option value="' + esc(a.RDAccountNo) + '">' + esc(a.RDAccountNo + ' — ' + a.MemberName) + '</option>').join('');
    const lnOpts = (d.loans || []).map(l => '<option value="' + esc(l.loanId) + '">' + esc(l.loanId + ' — ' + l.memberName) + '</option>').join('');
    $('bk-trf-from').innerHTML = type.startsWith('PIGMY_') ? memOpts : (type.startsWith('SB_') ? sbOpts : rdOpts);
    $('bk-trf-to').innerHTML = type.endsWith('_SB') ? sbOpts : lnOpts;
  }

  function renderOverview(d) {
    if (!d) return;
    const s = d.summary || {};
    $('bk-kpi-sb').textContent = inr(s.sbTotalBalance || 0);
    $('bk-kpi-rd').textContent = inr(s.rdTotalDeposited || 0);
    $('bk-kpi-fd').textContent = inr(s.fdTotalPrincipal || 0);
    $('bk-kpi-sh').textContent = inr(s.shareTotalCapital || 0);

    const memOpts = (d.members || []).map(m => '<option value="' + esc(m.memberId) + '">' + esc(m.memberName + ' (' + m.memberId + ')') + '</option>').join('') || '<option value="">No members</option>';
    ['bk-sb-mem', 'bk-rd-mem', 'bk-fd-mem', 'bk-sh-mem'].forEach(id => { if ($(id)) $(id).innerHTML = memOpts; });
    if ($('bk-sb-acc')) $('bk-sb-acc').innerHTML = (d.sbAccounts || []).map(a => '<option value="' + esc(a.SBAccountNo) + '">' + esc(a.SBAccountNo + ' — ' + a.MemberName) + '</option>').join('') || '<option value="">No SB</option>';
    if ($('bk-rd-acc')) $('bk-rd-acc').innerHTML = (d.rdAccounts || []).map(a => '<option value="' + esc(a.RDAccountNo) + '">' + esc(a.RDAccountNo + ' — ' + a.MemberName) + '</option>').join('') || '<option value="">No RD</option>';
    if ($('bk-emi-loan')) $('bk-emi-loan').innerHTML = (d.loans || []).map(l => '<option value="' + esc(l.loanId) + '">' + esc(l.loanId + ' — ' + l.memberName) + '</option>').join('') || '<option value="">No loans</option>';
    const extBanks = d.externalBanks || [];
    if ($('bk-et-bank')) $('bk-et-bank').innerHTML = extBanks.map(b => '<option value="' + esc(b.ExtBankID || b.BankID) + '">' + esc((b.BankName || 'Bank') + ' — ' + inr(b.CurrentBalance || 0)) + '</option>').join('') || '<option value="">Add bank first</option>';

    $('bk-sb-tbody').innerHTML = (d.sbAccounts || []).map(a => '<tr><td><strong>' + esc(a.SBAccountNo) + '</strong></td><td>' + esc(a.MemberName) + '</td><td>' + esc(a.Village || '-') + '</td><td class="text-right fw-bold text-success">' + inr(a.CurrentBalance) + '</td><td>' + esc(a.Status) + '</td></tr>').join('') || '<tr><td colspan="5" class="text-center text-muted">No SB accounts.</td></tr>';
    $('bk-rd-tbody').innerHTML = (d.rdAccounts || []).map(a => '<tr><td><strong>' + esc(a.RDAccountNo) + '</strong></td><td>' + esc(a.MemberName) + '</td><td>' + inr(a.MonthlyAmount) + '</td><td>' + esc(a.PaidInstallments + '/' + a.TenureMonths) + '</td><td class="text-right">' + inr(a.TotalDeposited) + '</td><td class="text-right text-success">' + inr(a.MaturityAmount) + '</td><td>' + esc(a.Status) + '</td></tr>').join('') || '<tr><td colspan="7" class="text-center text-muted">No RD accounts.</td></tr>';

    
    // FD Accounts Table with Bond Print + Renew + Close
    const fds = d.fdAccounts || []; bkCache.fdRows = fds;
    $('bk-fd-tbody').innerHTML = fds.map((f, i) => {
      const fdNo = f.FDNo || f.FDAccountNo || '';
      const fdPrin = f.Principal !== undefined ? f.Principal : (f.PrincipalAmount || 0);
      const st = String(f.Status || 'ACTIVE').toUpperCase();
      const lien = String(f.LienFlag || '').toUpperCase() === 'YES';
      return '<tr><td><strong>' + esc(fdNo) + '</strong>' + (lien ? ' <span class="role-badge badge-status-danger">LIEN</span>' : '') + '</td><td>' + esc(f.MemberName) + '</td><td class="text-right fw-bold">' + inr(fdPrin) + '</td><td>' + esc((f.InterestRatePct || 0) + '% / ' + (f.TenureMonths || 0) + 'm') + '</td><td class="text-right text-success fw-bold">' + inr(f.MaturityAmount || 0) + '</td><td><span class="role-badge ' + (st === 'ACTIVE' ? 'badge-status-ok' : 'badge-inactive') + '">' + esc(st) + '</span></td>' +
        '<td><div class="flex-wrap"><button type="button" class="btn-kt-primary btn-sm-kt bk-fd-print" data-idx="' + i + '">Bond</button>' +
        (st === 'ACTIVE' && !lien ? '<button type="button" class="btn-outline-kt btn-sm-kt bk-fd-act" data-act="RENEW" data-id="' + esc(fdNo) + '">Renew</button><button type="button" class="btn-outline-kt btn-sm-kt bk-fd-act" data-act="PREMATURE_CLOSE" data-id="' + esc(fdNo) + '">Close</button>' : '') + '</div></td></tr>';
    }).join('') || '<tr><td colspan="7" class="text-center text-muted">No FD accounts yet.</td></tr>';
    $('bk-fd-tbody').querySelectorAll('.bk-fd-print').forEach(b => b.addEventListener('click', () => printFdBond(bkCache.fdRows[+b.getAttribute('data-idx')])));
    $('bk-fd-tbody').querySelectorAll('.bk-fd-act').forEach(b => b.addEventListener('click', () => {
      const act = b.getAttribute('data-act'), id = b.getAttribute('data-id');
      if (!window.confirm(act + ' FD ' + id + '?')) return;
      kt().callServer('closeOrRenewFd', kt().state.sessionToken, { fdNo: id, fdAccountNo: id, action: act, penaltyPct: act === 'PREMATURE_CLOSE' ? 1 : 0 }).then(r => { showMsg((r && r.message) || 'Done', r && r.success ? 'success' : 'danger'); loadBankingOverview(true); });
    }));
    

    const shRows = d.shareTxns || [];
    $('bk-sh-tbody').innerHTML = shRows.map((r, i) => '<tr><td>' + esc(r.Date) + '</td><td>' + esc(r.MemberName) + '</td><td>' + esc(r.TxnType) + '</td><td>' + esc(r.NumShares) + '</td><td class="text-right fw-bold">' + inr(r.Amount) + '</td><td><button type="button" class="btn-kt-primary btn-sm-kt bk-btn-sh-print" data-idx="' + i + '">Print</button></td></tr>').join('') || '<tr><td colspan="6" class="text-center text-muted">No share entries.</td></tr>';
    $('bk-sh-tbody').querySelectorAll('.bk-btn-sh-print').forEach(b => b.addEventListener('click', () => printShareCertificate(shRows[+b.getAttribute('data-idx')])));

    $('bk-trf-tbody').innerHTML = (d.transfers || []).map(r => '<tr><td>' + esc(r.Date) + '</td><td>' + esc(r.TransferID) + '</td><td>' + esc(r.TransferType) + '</td><td>' + esc(r.FromID + ' → ' + r.ToID) + '</td><td class="text-right fw-bold">' + inr(r.Amount) + '</td></tr>').join('') || '<tr><td colspan="5" class="text-center text-muted">No transfers.</td></tr>';
    $('bk-emi-tbody').innerHTML = (d.loanRepayments || []).map(r => '<tr><td>' + esc(r.Date) + '</td><td>' + esc(r.LoanID) + '</td><td>' + esc(r.MemberName) + '</td><td class="text-right fw-bold text-success">' + inr(r.TotalPaid) + '</td><td class="text-right">' + inr(r.BalanceAfter) + '</td><td>' + esc(r.Mode) + '</td></tr>').join('') || '<tr><td colspan="6" class="text-center text-muted">No repayments.</td></tr>';
    $('bk-eb-tbody').innerHTML = extBanks.map(b => '<tr><td><strong>' + esc(b.BankName || '-') + '</strong></td><td>' + esc(b.BranchName || '-') + '</td><td>' + esc(b.AccountNo || '-') + '</td><td>' + esc(b.IFSC || '-') + '</td><td class="text-right fw-bold text-success">' + inr(b.CurrentBalance || 0) + '</td></tr>').join('') || '<tr><td colspan="5" class="text-center text-muted">No external banks.</td></tr>';
    renderTransferDropdowns();
  }

  function loadBankingOverview() {
    injectBankingShell();
    const KT = kt(); if (!KT || !KT.state.sessionToken) return;
    KT.callServer('getBankingOverview', KT.state.sessionToken).then(res => {
      if (res && res.success) { bkCache.data = res; bkCache.ts = Date.now(); renderOverview(res); }
      else if (res && res.message) showMsg(res.message, 'danger');
    }).catch(err => showMsg(err.message, 'danger'));
  }

  /* ============================================================================
   * SECTION 12.5: LOAN STATEMENT, DAYBOOK (INCL. FD) & PANCHAYATH POOL
   * ============================================================================ */

  function loadLoanStatement() {
    const KT = kt(), lid = $('bk-emi-loan').value; if (!lid) return;
    KT.callServer('getLoanStatementData', KT.state.sessionToken, lid).then(res => {
      if (!res || !res.success) { showMsg((res && res.message) || 'Error', 'danger'); return; }
      lastLoanStmt = res; const l = res.loan || {}, sum = res.summary || {}, rows = res.repayments || [];
      $('bk-ln-stmt-title').textContent = 'Loan: ' + (l.LoanID || lid) + ' — ' + (l.MemberName || '');
      $('bk-ln-stmt-body').innerHTML = '<div class="preview-box mb-2"><div class="preview-row"><span>Total Paid</span><strong class="text-success">' + inr(sum.totalPaid || 0) + '</strong></div><div class="preview-row"><span>Balance</span><strong class="text-danger">' + inr(l.Balance || sum.balance || 0) + '</strong></div></div>' +
        '<div class="table-wrap"><table class="kt-table"><thead><tr><th>Date</th><th>Ref</th><th class="text-right">Total</th><th class="text-right">Balance</th></tr></thead><tbody>' +
        (rows.map(r => '<tr><td>' + esc(r.Date) + '</td><td>' + esc(r.RepayID) + '</td><td class="text-right">' + inr(r.TotalPaid) + '</td><td class="text-right">' + inr(r.BalanceAfter) + '</td></tr>').join('') || '<tr><td colspan="4" class="text-center text-muted">No entries</td></tr>') + '</tbody></table></div>';
      $('bk-ln-stmt-wrap').classList.remove('d-none');
    });
  }

  function loadDaybook() {
    const KT = kt(), dt = ($('bk-db-date').value || '').trim();
    KT.callServer('getDaybookSummary', KT.state.sessionToken, dt).then(res => {
      if (!res || !res.success) { showMsg((res && res.message) || 'Error', 'danger'); return; }
      const r = res.receipts || {}, p = res.payments || {}; lastDaybookNetCash = num(res.netCashFlow || 0);
      const sur = $('bk-db-surplus');
      if (num(res.surplusToDeposit) > 0 && num(res.branchCashLimit) > 0) {
        sur.textContent = 'Surplus Alert: Cash exceeds ' + inr(res.branchCashLimit) + '. Deposit ' + inr(res.surplusToDeposit) + ' to BDCC/SBI.';
        sur.classList.remove('d-none');
      } else sur.classList.add('d-none');
      $('bk-db-body').innerHTML =
        '<div class="kt-card"><h4 class="mb-2 text-success">Receipts (In)</h4>' +
          '<div class="preview-row"><span>Pigmy</span><strong>' + inr(r.pigmy) + '</strong></div>' +
          '<div class="preview-row"><span>SB / RD</span><strong>' + inr(num(r.sbDeposit) + num(r.rdInstallment)) + '</strong></div>' +
          '<div class="preview-row"><span>FD Deposits</span><strong>' + inr(r.fdDeposit || 0) + '</strong></div>' +
          '<div class="preview-row"><span>Shares / EMI</span><strong>' + inr(num(r.shares) + num(r.loanEmi)) + '</strong></div>' +
          '<div class="preview-row big"><span>Total In</span><strong class="text-success">' + inr(r.total) + '</strong></div></div>' +
        '<div class="kt-card"><h4 class="mb-2 text-danger">Payments (Out)</h4>' +
          '<div class="preview-row"><span>SB Withdrawal</span><strong>' + inr(p.sbWithdrawal) + '</strong></div>' +
          '<div class="preview-row"><span>FD Payouts</span><strong>' + inr(p.fdPayout || 0) + '</strong></div>' +
          '<div class="preview-row"><span>Share Refund</span><strong>' + inr(p.shareRefund) + '</strong></div>' +
          '<div class="preview-row big"><span>Net Cash Flow</span><strong class="text-primary">' + inr(res.netCashFlow) + '</strong></div></div>';
      recalcDenoms();
    });
  }

  function loadPoolStatus() {
    const box = $('bk-pool-body'); box.innerHTML = 'Loading...';
    kt().callServer('getPanchayathPoolStatus', kt().state.sessionToken).then(res => {
      if (!res || !res.success) { box.innerHTML = '<div class="text-danger">' + esc((res && res.message) || 'Not available') + '</div>'; return; }
      const rows = res.handovers || res.pending || [];
      box.innerHTML = rows.length ? '<div class="table-wrap"><table class="kt-table"><thead><tr><th>ID</th><th>Agent</th><th class="text-right">Amount</th><th>Status</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + esc(r.HandoverID || r.id || '-') + '</td><td>' + esc(r.FromAgentName || r.agentName || '-') + '</td><td class="text-right fw-bold">' + inr(r.Amount || r.amount || 0) + '</td><td>' + esc(r.Status || r.status || '-') + '</td></tr>').join('') + '</tbody></table></div>'
        : '<div class="text-muted">No pending Panchayath Pool handovers.</div>';
    }).catch(e => { box.innerHTML = '<div class="text-danger">' + esc(e.message) + '</div>'; });
  }

  /* ============================================================================
   * SECTION 12.6: EVENT BINDINGS
   * ============================================================================ */

  function bindBankingEvents() {
    const KT = kt();
    $('bk-btn-refresh').addEventListener('click', loadBankingOverview);
    document.querySelectorAll('#bk-subtabs .filter-pill').forEach(btn => btn.addEventListener('click', () => setSubTab(btn.getAttribute('data-bkt'))));
    ['bk-rd-monthly', 'bk-rd-months', 'bk-rd-rate'].forEach(id => $(id).addEventListener('input', updateRdEstimate));
    ['bk-fd-prin', 'bk-fd-rate', 'bk-fd-months', 'bk-fd-type'].forEach(id => { $(id).addEventListener('input', updateFdEstimate); $(id).addEventListener('change', updateFdEstimate); });
    $('bk-btn-sh-blank').addEventListener('click', () => printShareCertificate({}, 'BLANK'));
    $('bk-btn-fd-blank').addEventListener('click', () => printFdBond({}, 'BLANK'));
    $('bk-trf-type').addEventListener('change', renderTransferDropdowns);
    $('bk-btn-db-load').addEventListener('click', loadDaybook);
    $('bk-btn-pool-load').addEventListener('click', loadPoolStatus);
    document.querySelectorAll('.bk-denom-inp').forEach(inp => inp.addEventListener('input', recalcDenoms));
    $('bk-btn-ln-stmt').addEventListener('click', loadLoanStatement);
    $('bk-btn-ln-wa').addEventListener('click', () => { if (lastLoanStmt && lastLoanStmt.loan) KT.shareWhatsApp(lastLoanStmt.loan.Mobile, 'Loan ' + lastLoanStmt.loan.LoanID + ' Balance: ' + inr(lastLoanStmt.loan.Balance)); });
    $('bk-mp-btn-setpin').addEventListener('click', () => {
      const mid = $('bk-mp-mid').value.trim(), pin = $('bk-mp-newpin').value.trim();
      if (!mid || !/^\d{4}$/.test(pin)) { showMsg('Enter Member ID and 4-digit PIN.', 'danger'); return; }
      KT.callServer('setMemberPortalPin', KT.state.sessionToken, mid, pin).then(r => { showMsg((r && r.message) || 'Done', r && r.success ? 'success' : 'danger'); if (r && r.success) $('bk-mp-newpin').value = ''; });
    });

    const bindForm = (formId, btnId, rpc, buildPayload) => $(formId).addEventListener('submit', e => {
      e.preventDefault(); hideMsg(); KT.setBtnLoading(btnId, true, 'Saving...');
      KT.callServer(rpc, KT.state.sessionToken, buildPayload()).then(res => {
        showMsg((res && res.message) || 'Done', res && res.success ? 'success' : 'danger');
        if (res && res.success) loadBankingOverview();
      }).catch(err => showMsg(err.message, 'danger')).finally(() => KT.setBtnLoading(btnId, false));
    });

    bindForm('bk-form-sb-open', 'bk-btn-sb-open', 'openSbAccount', () => ({ memberId: $('bk-sb-mem').value, openingDeposit: $('bk-sb-open-amt').value, interestRatePct: $('bk-sb-rate').value }));
    bindForm('bk-form-sb-txn', 'bk-btn-sb-txn', 'recordSbTransaction', () => ({ sbAccountNo: $('bk-sb-acc').value, txnType: $('bk-sb-type').value, mode: $('bk-sb-mode').value, amount: $('bk-sb-amt').value, refNo: $('bk-sb-ref').value }));
    bindForm('bk-form-rd-open', 'bk-btn-rd-open', 'openRdAccount', () => ({ memberId: $('bk-rd-mem').value, monthlyAmount: $('bk-rd-monthly').value, tenureMonths: $('bk-rd-months').value, interestRatePct: $('bk-rd-rate').value }));
    bindForm('bk-form-rd-txn', 'bk-btn-rd-txn', 'recordRdInstallment', () => ({ rdAccountNo: $('bk-rd-acc').value, amount: $('bk-rd-amt').value, mode: $('bk-rd-mode').value }));
    bindForm('bk-form-fd-open', 'bk-btn-fd-open', 'openFdAccount', () => ({ memberId: $('bk-fd-mem').value, principal: $('bk-fd-prin').value, interestRatePct: $('bk-fd-rate').value, tenureMonths: $('bk-fd-months').value, interestType: $('bk-fd-type').value, mode: $('bk-fd-mode').value }));
    bindForm('bk-form-share', 'bk-btn-share', 'recordShareTransaction', () => ({ memberId: $('bk-sh-mem').value, txnType: $('bk-sh-type').value, numShares: $('bk-sh-qty').value, faceValue: $('bk-sh-fv').value, mode: $('bk-sh-mode').value }));
    bindForm('bk-form-extbank', 'bk-btn-eb-save', 'saveExternalBank', () => ({ bankName: $('bk-eb-name').value.trim(), branchName: $('bk-eb-branch').value.trim(), accountNo: $('bk-eb-acc').value.trim(), ifsc: $('bk-eb-ifsc').value.trim(), openingBalance: $('bk-eb-bal').value }));
    bindForm('bk-form-exttxn', 'bk-btn-et-save', 'recordExternalBankTxn', () => ({ extBankId: $('bk-et-bank').value, txnType: $('bk-et-type').value, amount: $('bk-et-amt').value, chequeNo: $('bk-et-chq').value.trim(), payeeOrParty: $('bk-et-payee').value.trim(), purpose: $('bk-et-purpose').value.trim() }));
    bindForm('bk-form-trf', 'bk-btn-trf', 'executeAccountTransfer', () => {
      const type = $('bk-trf-type').value, fromVal = $('bk-trf-from').value, toVal = $('bk-trf-to').value;
      const p = { transferType: type, amount: $('bk-trf-amt').value, remarks: $('bk-trf-rem').value };
      if (type.startsWith('PIGMY_')) p.fromMemberId = fromVal; else p.fromAccountNo = fromVal;
      if (type.endsWith('_SB')) p.toAccountNo = toVal; else p.toLoanId = toVal;
      return p;
    });
    bindForm('bk-form-emi', 'bk-btn-emi', 'recordLoanRepayment', () => ({ loanId: $('bk-emi-loan').value, principalPaid: $('bk-emi-prin').value, interestPaid: $('bk-emi-int').value, penaltyPaid: $('bk-emi-pen').value, mode: $('bk-emi-mode').value, refNo: $('bk-emi-ref').value }));

    updateRdEstimate(); updateFdEstimate();
  }

  
/* ============================================================================
 * SECTION 12.7: READ-ONLY MEMBER PASSBOOK PORTAL (INCL. FD ACCOUNTS)
 * ============================================================================ */

function mpEsc_(s) {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function mpFmt_(n) {
  const num = parseFloat(n);
  if (!isFinite(num)) return '₹0.00';
  return '₹' + num.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ensureMemberPortalUI() {
  if (document.getElementById('kt-member-portal-modal')) return;

  // Add shortcut button inside Login Card if available
  const loginHost = document.querySelector('#view-login .card-body-pad') ||
                    document.querySelector('#view-login .login-card') ||
                    document.getElementById('view-login');
  if (loginHost && !document.getElementById('btn-open-member-portal')) {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'text-align:center;margin-top:12px;padding-top:10px;border-top:1px dashed rgba(15,23,42,0.18);';
    wrap.innerHTML =
      '<button type="button" id="btn-open-member-portal" class="btn-soft" ' +
      'style="width:100%;padding:9px 12px;border-radius:10px;border:1px solid #0ea5e9;background:#e0f2fe;color:#0369a1;font-weight:700;cursor:pointer;">' +
        '📱 Member Passbook (Mobile + PIN)' +
      '</button>';
    loginHost.appendChild(wrap);
    const btn = document.getElementById('btn-open-member-portal');
    if (btn) btn.addEventListener('click', openMemberPortalModal);
  }

  // Create Member Passbook Modal
  const modal = document.createElement('div');
  modal.id = 'kt-member-portal-modal';
  modal.style.cssText = 'display:none;position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.65);overflow-y:auto;padding:16px;';
  modal.innerHTML =
    '<div style="max-width:520px;margin:20px auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 20px 50px rgba(0,0,0,0.35);">' +
      '<div style="background:linear-gradient(135deg,#0284c7,#0f766e);color:#fff;padding:14px 18px;display:flex;justify-content:space-between;align-items:center;">' +
        '<div>' +
          '<div style="font-weight:800;font-size:16px;">Member Passbook Portal</div>' +
          '<div style="font-size:11px;opacity:0.9;">Read-Only • Pigmy, SB, RD, FD, Shares &amp; Loans</div>' +
        '</div>' +
        '<button type="button" id="mp-btn-close" style="background:rgba(255,255,255,0.2);border:none;color:#fff;border-radius:8px;padding:6px 10px;cursor:pointer;font-weight:700;">✕</button>' +
      '</div>' +
      '<div style="padding:16px;">' +
        '<div id="mp-login-form">' +
          '<div style="margin-bottom:10px;">' +
            '<label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">App ID / Society Code</label>' +
            '<input id="mp-app-id" type="text" placeholder="e.g. 10001" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:10px;">' +
          '</div>' +
          '<div style="margin-bottom:10px;">' +
            '<label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">Registered Mobile Number</label>' +
            '<input id="mp-mobile" type="tel" maxlength="10" placeholder="10-digit mobile" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:10px;">' +
          '</div>' +
          '<div style="margin-bottom:12px;">' +
            '<label style="display:block;font-size:12px;font-weight:700;margin-bottom:4px;">4-Digit Passbook PIN</label>' +
            '<input id="mp-pin" type="password" maxlength="4" placeholder="••••" style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:10px;">' +
          '</div>' +
          '<div id="mp-err" style="display:none;background:#fef2f2;color:#b91c1c;border:1px solid #fecaca;padding:8px 10px;border-radius:8px;font-size:12px;margin-bottom:10px;"></div>' +
          '<button type="button" id="mp-btn-submit" style="width:100%;padding:11px;border:none;border-radius:10px;background:linear-gradient(135deg,#0284c7,#0f766e);color:#fff;font-weight:800;cursor:pointer;">View My Passbook</button>' +
        '</div>' +
        '<div id="mp-dashboard" style="display:none;"></div>' +
      '</div>' +
    '</div>';
  document.body.appendChild(modal);

  document.getElementById('mp-btn-close').addEventListener('click', closeMemberPortalModal);
  document.getElementById('mp-btn-submit').addEventListener('click', submitMemberPortalLogin);
}

function openMemberPortalModal() {
  ensureMemberPortalUI();
  const modal = document.getElementById('kt-member-portal-modal');
  const appEl = document.getElementById('mp-app-id');
  if (appEl && !appEl.value) {
    appEl.value = (window.KT_DEFAULT_APP_ID || (window.KT && KT.state && KT.state.appId) || '10001');
  }
  const errEl = document.getElementById('mp-err');
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
  document.getElementById('mp-login-form').style.display = 'block';
  document.getElementById('mp-dashboard').style.display = 'none';
  if (modal) modal.style.display = 'block';
}

function closeMemberPortalModal() {
  const modal = document.getElementById('kt-member-portal-modal');
  if (modal) modal.style.display = 'none';
}

function submitMemberPortalLogin() {
  const appId = String((document.getElementById('mp-app-id') || {}).value || '').trim();
  const mobile = String((document.getElementById('mp-mobile') || {}).value || '').replace(/\D/g, '').slice(-10);
  const pin = String((document.getElementById('mp-pin') || {}).value || '').trim();
  const errEl = document.getElementById('mp-err');
  const btn = document.getElementById('mp-btn-submit');

  if (!appId || mobile.length !== 10 || pin.length < 4) {
    errEl.textContent = 'Enter valid App ID, 10-digit Mobile, and 4-digit PIN.';
    errEl.style.display = 'block';
    return;
  }

  errEl.style.display = 'none';
  btn.disabled = true;
  btn.textContent = 'Checking...';

  google.script.run
    .withSuccessHandler(function(res) {
      btn.disabled = false;
      btn.textContent = 'View My Passbook';
      if (!res || !res.success) {
        errEl.textContent = (res && res.message) ? res.message : 'Invalid Mobile or PIN.';
        errEl.style.display = 'block';
        return;
      }
      renderMemberPortalDashboard_(res);
    })
    .withFailureHandler(function(err) {
      btn.disabled = false;
      btn.textContent = 'View My Passbook';
      errEl.textContent = (err && err.message) ? err.message : 'Unable to load passbook.';
      errEl.style.display = 'block';
    })
    .getMemberPortalData(appId, mobile, pin);
}

function renderMemberPortalDashboard_(res) {
  const mem = res.member || {};
  const sbList = Array.isArray(res.sbAccounts) ? res.sbAccounts : [];
  const rdList = Array.isArray(res.rdAccounts) ? res.rdAccounts : [];
  const fdList = Array.isArray(res.fdAccounts) ? res.fdAccounts : [];
  const loans = Array.isArray(res.loans) ? res.loans : [];

  const sbRows = sbList.length
    ? sbList.map(function(a) {
        return '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">' +
          '<span><b>' + mpEsc_(a.SBAccountNo || a.accountNo || '') + '</b></span>' +
          '<span style="color:#0f766e;font-weight:700;">' + mpFmt_(a.CurrentBalance || a.balance || 0) + '</span>' +
        '</div>';
      }).join('')
    : '<div style="font-size:12px;color:#64748b;">No SB account</div>';

  const rdRows = rdList.length
    ? rdList.map(function(r) {
        return '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">' +
          '<span><b>' + mpEsc_(r.RDAccountNo || r.accountNo || '') + '</b> (' + mpEsc_(r.PaidInstallments || 0) + '/' + mpEsc_(r.TenureMonths || 0) + ')</span>' +
          '<span style="color:#0369a1;font-weight:700;">' + mpFmt_(r.TotalDeposited || r.deposited || 0) + '</span>' +
        '</div>';
      }).join('')
    : '<div style="font-size:12px;color:#64748b;">No RD account</div>';

  const fdRows = fdList.length
    ? fdList.map(function(f) {
        return '<div style="padding:7px 0;border-bottom:1px solid #f1f5f9;font-size:12px;">' +
          '<div style="display:flex;justify-content:space-between;">' +
            '<b>' + mpEsc_(f.FDNo || '') + '</b>' +
            '<span style="color:#7c3aed;font-weight:700;">' + mpFmt_(f.Principal || 0) + '</span>' +
          '</div>' +
          '<div style="color:#475569;margin-top:2px;">' +
            'Rate: ' + mpEsc_(f.InterestRatePct || 0) + '% • Mat: ' + mpFmt_(f.MaturityAmount || 0) + ' (' + mpEsc_(f.MaturityDate || '-') + ') • ' + mpEsc_(f.Status || 'ACTIVE') +
          '</div>' +
        '</div>';
      }).join('')
    : '<div style="font-size:12px;color:#64748b;">No FD bonds</div>';

  const loanRows = loans.length
    ? loans.map(function(l) {
        return '<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">' +
          '<span><b>' + mpEsc_(l.LoanID || '') + '</b> (' + mpEsc_(l.Status || '') + ')</span>' +
          '<span style="color:#b45309;font-weight:700;">' + mpFmt_(l.AmountApproved || l.AmountRequested || 0) + '</span>' +
        '</div>';
      }).join('')
    : '<div style="font-size:12px;color:#64748b;">No active loans</div>';

  const dash = document.getElementById('mp-dashboard');
  dash.innerHTML =
    '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:12px;">' +
      '<div style="font-weight:800;font-size:15px;color:#0f172a;">' + mpEsc_(mem.memberName || mem.MemberName || '') + '</div>' +
      '<div style="font-size:12px;color:#475569;">ID: ' + mpEsc_(mem.memberId || mem.MemberID || '') + ' • ' + mpEsc_(mem.village || mem.Village || '') + '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">' +
        '<div style="background:#ecfdf5;padding:8px;border-radius:8px;">' +
          '<div style="font-size:11px;color:#047857;">Pigmy Balance</div>' +
          '<div style="font-size:15px;font-weight:800;color:#065f46;">' + mpFmt_(mem.pigmyBalance || mem.TotalPigmyBalance || 0) + '</div>' +
        '</div>' +
        '<div style="background:#eff6ff;padding:8px;border-radius:8px;">' +
          '<div style="font-size:11px;color:#1d4ed8;">Share Capital</div>' +
          '<div style="font-size:15px;font-weight:800;color:#1e3a8a;">' + mpFmt_(mem.shareCapital || mem.ShareCapital || 0) + '</div>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div style="margin-bottom:10px;"><div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:4px;">SB Accounts</div>' + sbRows + '</div>' +
    '<div style="margin-bottom:10px;"><div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:4px;">RD Accounts</div>' + rdRows + '</div>' +
    '<div style="margin-bottom:10px;"><div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:4px;">FD Bonds</div>' + fdRows + '</div>' +
    '<div style="margin-bottom:14px;"><div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:4px;">Loans</div>' + loanRows + '</div>' +
    '<button type="button" id="mp-btn-logout" style="width:100%;padding:10px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;color:#334155;font-weight:700;cursor:pointer;">Logout Passbook</button>';

  document.getElementById('mp-login-form').style.display = 'none';
  dash.style.display = 'block';
  document.getElementById('mp-btn-logout').addEventListener('click', function() {
    document.getElementById('mp-pin').value = '';
    dash.style.display = 'none';
    document.getElementById('mp-login-form').style.display = 'block';
  });
}

window.ktOpenMemberPortal = openMemberPortalModal;

function init() {
  if (window.KT && window.KT.moduleLoaders) {
    window.KT.moduleLoaders.banking = typeof loadBankingOverview === 'function' ? loadBankingOverview : function() {};
  }
  if (typeof injectBankingShell === 'function') injectBankingShell();
  ensureMemberPortalUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

})();
