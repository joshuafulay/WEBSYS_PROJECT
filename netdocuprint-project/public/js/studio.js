/* 
   NETDOCUPRINT — HANDOVER STUDIO, A4 RENDERER & PDF EXPORT (JS/STUDIO.JS)
   */

// BRAND LOGO, NAVIGATION & TEMPLATE SWITCHING
function handleLogoUpload(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    commonState.companyLogo = e.target.result;
    updateLogoPreviewUI();
    renderDocumentPreview();
  };
  reader.readAsDataURL(file);
}

function removeLogo() {
  commonState.companyLogo = '';
  const input = document.getElementById('company-logo-file');
  if (input) input.value = '';
  updateLogoPreviewUI();
  renderDocumentPreview();
}

function updateLogoPreviewUI() {
  const box = document.getElementById('company-logo-preview');
  const removeBtn = document.getElementById('btn-remove-logo');
  if (!box) return;
  if (commonState.companyLogo) {
    box.innerHTML = `<img src="${commonState.companyLogo}" alt="Logo" class="w-full h-full object-contain bg-white p-0.5">`;
    box.classList.remove('hidden');
    removeBtn?.classList.remove('hidden');
  } else {
    box.innerHTML = '';
    box.classList.add('hidden');
    removeBtn?.classList.add('hidden');
  }
}

function setActiveJumpPill(sectionId) {
  document.querySelectorAll('.jump-pill').forEach(btn => {
    btn.className = 'jump-pill font-medium px-3 py-1.5 rounded-none cursor-pointer whitespace-nowrap';
  });
  const activeBtn = document.getElementById(`jump-btn-${sectionId}`);
  if (activeBtn) {
    activeBtn.className = 'jump-pill active-jump font-semibold px-3 py-1.5 rounded-none cursor-pointer whitespace-nowrap';
  }
}

function jumpToFormSection(sectionId) {
  const target = document.getElementById(sectionId);
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
  setActiveJumpPill(sectionId);
  target.classList.remove('section-highlight-flash');
  void target.offsetWidth;
  target.classList.add('section-highlight-flash');
}

function initFormScrollSpy() {
  const form = document.getElementById('doc-form');
  if (!form) return;
  form.addEventListener('scroll', () => {
    const ids = ['sec-provider', 'sec-client', 'sec-specs', 'sec-signature'];
    const top = form.getBoundingClientRect().top;
    let current = ids[0];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && el.getBoundingClientRect().top - top <= 80) current = id;
    }
    setActiveJumpPill(current);
  }, { passive: true });
}

function switchScreen(screenName) {
  if (!document.getElementById(`screen-${screenName}`)) {
    goToScreen(screenName);
    return;
  }

  ['home', 'studio', 'vault', 'analytics', 'tools'].forEach(s => {
    document.getElementById(`screen-${s}`)?.classList.add('hidden');

    const navEl = document.getElementById(`nav-${s}`);
    if (navEl) navEl.className = 'h-full text-sm font-medium text-slate-600 hover:text-[#0d9488] border-b-2 border-transparent px-1 flex items-center gap-1.5 cursor-pointer';

    const mNavEl = document.getElementById(`mnav-${s}`);
    if (mNavEl) mNavEl.className = 'flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-600 cursor-pointer';
  });

  document.getElementById(`screen-${screenName}`)?.classList.remove('hidden');

  const activeNav = document.getElementById(`nav-${screenName}`);
  if (activeNav) activeNav.className = 'h-full text-sm font-semibold text-[#0d9488] border-b-2 border-[#0d9488] px-1 flex items-center gap-1.5 cursor-pointer';

  const activeMNav = document.getElementById(`mnav-${screenName}`);
  if (activeMNav) activeMNav.className = 'flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#0d9488] cursor-pointer';

  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (screenName === 'home') renderHomeOverview();
  if (screenName === 'studio') {
    setMobileStudioPane('editor');
    setTimeout(() => {
      initStudioMiniMap();
      syncStudioMapMarkers(true);
      initSignaturePad();
      syncSignatureCanvasSize(true);
    }, 80);
  }
  if (screenName === 'vault') renderVaultTable();
  if (screenName === 'analytics') renderAnalyticsScreen();
}

function launchTemplateFromHome(tmpl) {
  if (currentPageScreen() !== 'studio') { goToScreen('studio', { type: 'template', template: tmpl }); return; }
  selectTemplate(tmpl);
  switchScreen('studio');
}

function selectTemplate(tmpl) {
  currentTemplate = tmpl;
  ['handover', 'lan', 'tags', 'rack', 'diag'].forEach(t => {
    const pill = document.getElementById(`tab-${t}`);
    if (pill) pill.classList.toggle('active-pill', t === tmpl);
  });

  const cfg = TEMPLATE_NAV_CONFIG[tmpl] || TEMPLATE_NAV_CONFIG.handover;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('jump-btn-sec-specs', cfg.jump04);
  setTxt('jump-btn-sec-signature', cfg.jump05);
  setTxt('sec-specs-title', cfg.title04);
  setTxt('sec-specs-badge', cfg.badge04);
  setTxt('sec-signature-title', cfg.title05);

  renderDynamicFields();
  renderDocumentPreview();
}

// DYNAMIC TEMPLATE FORM RENDERER
function renderDynamicFields() {
  const container = document.getElementById('dynamic-template-fields-container');
  if (!container) return;
  const d = templateState[currentTemplate];
  const dis = isClientLocked ? 'disabled' : '';

  const field = (label, key, cls = '') => `
    <div>
      <label class="block text-xs font-semibold text-slate-700 mb-1">${label}</label>
      <input type="text" ${dis} value="${escapeHtml(d[key])}" oninput="handleTemplateInput('${key}', this.value)" class="form-input w-full ${cls}">
    </div>
  `;

  if (currentTemplate === 'handover') {
    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Circuit Type', 'circuitType')}${field('Bandwidth', 'bandwidth')}</div>
      <div class="grid grid-cols-2 gap-3">${field('Assigned WAN IP', 'wanIp', 'font-mono')}${field('Subnet Mask', 'wanSubnet', 'font-mono')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${field('Default Gateway', 'wanGateway', 'font-mono')}${field('DNS Resolvers', 'dnsServers', 'font-mono')}${field('Service VLAN', 'vlanId', 'font-mono')}</div>
      <div class="grid grid-cols-3 gap-2.5">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Optical RX</label>
          <input type="number" step="0.1" ${dis} value="${escapeHtml(d.rxPower)}" oninput="handleTemplateInput('rxPower', this.value)" class="form-input w-full font-mono">
        </div>
        ${field('Optical TX', 'txPower', 'font-mono')}
        ${field('ONT Serial', 'ontSerial', 'font-mono')}
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Acceptance Remarks</label>
        <textarea rows="2" ${dis} oninput="handleTemplateInput('remarks', this.value)" class="form-input w-full">${escapeHtml(d.remarks)}</textarea>
      </div>
    `;
  } else if (currentTemplate === 'lan') {
    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Switch Model', 'switchModel')}${field('Management IP', 'switchMgmtIp', 'font-mono')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('LAN CIDR Block', 'lanSubnet', 'font-mono')}${field('DHCP Pool', 'dhcpRange', 'font-mono')}</div>
      ${field('VLAN Trunk Plan', 'vlanList', 'font-mono')}
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Uplink Port', 'uplinkPort', 'font-mono')}${field('PoE+ Budget', 'poeBudget')}</div>
      ${field('Cabling Certification', 'cableCert')}
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Switching Notes</label>
        <textarea rows="2" ${dis} oninput="handleTemplateInput('notes', this.value)" class="form-input w-full">${escapeHtml(d.notes)}</textarea>
      </div>
    `;
  } else if (currentTemplate === 'tags') {
    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('ODF Port', 'odfPort', 'font-mono')}${field('NAP / Closure ID', 'napBox', 'font-mono')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Splitter Ratio', 'splitterRatio', 'font-mono')}${field('TIA-598-C Core', 'fiberCore')}</div>
      <div class="grid grid-cols-2 gap-3">
        ${field('Drop Span', 'dropLength')}
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tag Copies</label>
          <select ${dis} onchange="handleTemplateInput('tagCount', this.value)" class="form-input w-full">
            <option value="2" ${d.tagCount === '2' ? 'selected' : ''}>2 Large Tags</option>
            <option value="4" ${d.tagCount === '4' ? 'selected' : ''}>4 Standard Tags</option>
            <option value="6" ${d.tagCount === '6' ? 'selected' : ''}>6 Compact Tags</option>
          </select>
        </div>
      </div>
      ${field('Conduit / Riser Pathway', 'routePath')}
    `;
  } else if (currentTemplate === 'rack') {
    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Facility Room', 'rackLocation')}${field('Cabinet ID', 'cabinetId', 'font-mono')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Edge Router / CPE', 'routerModel')}${field('Serial Number', 'routerSerial', 'font-mono')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('UPS System', 'upsModel')}${field('Battery Runtime', 'upsBattery')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Temp / Humidity', 'tempC', 'font-mono')}${field('Grounding', 'groundingStatus')}</div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Audit Findings</label>
        <textarea rows="2" ${dis} oninput="handleTemplateInput('auditNotes', this.value)" class="form-input w-full">${escapeHtml(d.auditNotes)}</textarea>
      </div>
    `;
  } else if (currentTemplate === 'diag') {
    container.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('2.4 GHz SSID', 'ssid24')}${field('5 GHz SSID', 'ssid5')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${field('Channel Plan', 'channelPlan', 'font-mono')}${field('Signal RSSI / SNR', 'rssiDbm', 'font-mono')}</div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">${field('Gateway RTT', 'gatewayPing', 'font-mono')}${field('DNS RTT', 'dnsPing', 'font-mono')}${field('Packet Loss', 'packetLoss', 'font-mono')}</div>
      <div class="grid grid-cols-2 gap-3">${field('Download Speed', 'speedDown', 'font-mono')}${field('Upload Speed', 'speedUp', 'font-mono')}</div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Triage Conclusion</label>
        <textarea rows="2" ${dis} oninput="handleTemplateInput('triageVerdict', this.value)" class="form-input w-full">${escapeHtml(d.triageVerdict)}</textarea>
      </div>
    `;
  }
}

// OPTICAL POWER VALIDATION & QR PAYLOAD
function evaluateOpticalStatus() {
  const rx = parseFloat(templateState.handover.rxPower);
  const el = document.getElementById('sidebar-validation-status');
  if (isNaN(rx)) {
    if (el) { el.textContent = 'UNVERIFIED'; el.className = 'text-slate-500 font-bold'; }
    return { label: 'UNVERIFIED', pass: true };
  }
  if (rx >= -25.0 && rx <= -8.0) {
    if (el) { el.textContent = `PASS (${rx.toFixed(1)} dBm)`; el.className = 'text-emerald-600 font-bold'; }
    return { label: 'PASS (OPTIMAL)', pass: true };
  }
  if (rx < -25.0 && rx >= -28.0) {
    if (el) { el.textContent = `WARN (${rx.toFixed(1)} dBm)`; el.className = 'text-amber-600 font-bold'; }
    return { label: 'WARNING (MARGINAL)', pass: true };
  }
  if (el) { el.textContent = `FAIL (${rx.toFixed(1)} dBm)`; el.className = 'text-rose-600 font-bold'; }
  return { label: 'FAIL (OUT OF SPEC)', pass: false };
}

function buildVerifyQrPayload() {
  const params = new URLSearchParams();
  if (editingRecordId) {
    params.set('id', editingRecordId);
  } else if (commonState.woNumber && String(commonState.woNumber).trim()) {
    params.set('wo', String(commonState.woNumber).trim());
  } else {
    if (commonState.formDate) params.set('date', String(commonState.formDate).trim());
    if (currentTemplate) params.set('tmpl', currentTemplate);
  }

  const query = params.toString();
  try {
    if (window.location && /^https?:/.test(window.location.protocol)) {
      const baseUrl = new URL('verify.html', window.location.href).href;
      return query ? `${baseUrl}?${query}` : baseUrl;
    }
  } catch (e) {}
  return `verify.html${query ? '?' + query : ''}`;
}

function renderVerifyQrInto(container) {
  if (!container) return;
  const payload = buildVerifyQrPayload();
  container.innerHTML = '';
  container.title = `Verify Certificate: ${payload}`;

  const link = document.createElement('a');
  link.href = payload;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.cssText = 'display:block;width:66px;height:66px;background:#ffffff;line-height:0;';
  container.appendChild(link);

  if (typeof QRCode !== 'undefined') {
    try {
      new QRCode(link, {
        text: payload,
        width: 66,
        height: 66,
        colorDark: '#000000',
        colorLight: '#ffffff',
        correctLevel: typeof QRCode.CorrectLevel !== 'undefined' ? QRCode.CorrectLevel.L : 1
      });
      const canvas = link.querySelector('canvas');
      const img = link.querySelector('img');
      if (canvas && img) {
        try {
          img.src = canvas.toDataURL('image/png');
          img.style.cssText = 'display:block;width:66px;height:66px;image-rendering:pixelated;';
          canvas.style.display = 'none';
        } catch (err) {
          canvas.style.cssText = 'display:block;width:96px;height:96px;';
        }
      } else if (canvas) {
        canvas.style.cssText = 'display:block;width:96px;height:96px;';
      } else if (img) {
        img.style.cssText = 'display:block;width:66px;height:66px;image-rendering:pixelated;';
      }
      return;
    } catch (e) {
      console.warn('QRCode library fallback triggered:', e);
    }
  }

  const size = 21;
  const c = document.createElement('canvas');
  c.width = 66;
  c.height = 66;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 66, 66);
  ctx.fillStyle = '#000000';
  const cell = 66 / size;
  let hash = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const drawFinder = (ox, oy) => {
    ctx.fillRect(ox * cell, oy * cell, 7 * cell, 7 * cell);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect((ox + 1) * cell, (oy + 1) * cell, 5 * cell, 5 * cell);
    ctx.fillStyle = '#000000';
    ctx.fillRect((ox + 2) * cell, (oy + 2) * cell, 3 * cell, 3 * cell);
  };
  drawFinder(0, 0);
  drawFinder(size - 7, 0);
  drawFinder(0, size - 7);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if ((x < 8 && y < 8) || (x >= size - 8 && y < 8) || (x < 8 && y >= size - 8)) continue;
      hash = (Math.imul(hash ^ (x * 31 + y * 17), 1664525) + 1013904223) >>> 0;
      if ((hash & 1) === 1) ctx.fillRect(x * cell, y * cell, cell, cell);
    }
  }
  const fallbackImg = document.createElement('img');
  fallbackImg.src = c.toDataURL('image/png');
  fallbackImg.alt = 'Verify QR';
  fallbackImg.style.cssText = 'display:block;width:66px;height:66px;image-rendering:pixelated;';
  link.appendChild(fallbackImg);
}

// PRINTABLE A4 CERTIFICATE RENDERER
function renderDocumentPreview() {
  try {
    document.querySelectorAll('body > div, body > p, body > section, #studio-preview-main > div:not(#printable-canvas)').forEach(el => {
      if (el && el.id !== 'printable-canvas' && /opened as a file|localhost:3000/i.test(el.textContent || '')) {
        el.remove();
      }
    });
  } catch (e) {}

  const canvas = document.getElementById('printable-canvas');
  if (!canvas) return;
  saveStudioDraft();
  const opt = evaluateOpticalStatus();
  const geo = computeNetworkGeoMetrics();

  const logoHtml = commonState.companyLogo
    ? `<img src="${commonState.companyLogo}" alt="Logo" class="h-12 w-auto max-w-[130px] object-contain">`
    : '';

  const docTitles = {
    handover: { code: 'FORM-NOC-01', title: 'CIRCUIT COMMISSIONING & SERVICE ACCEPTANCE CERTIFICATE' },
    lan: { code: 'FORM-LAN-02', title: 'ENTERPRISE LAN & SWITCHING INFRASTRUCTURE HANDOVER' },
    tags: { code: 'TAG-OSP-03', title: 'OPTICAL FIBER DROP & ODF IDENTIFICATION LABELS' },
    rack: { code: 'AUD-IDF-04', title: 'CPE, SERVER RACK & POWER INFRASTRUCTURE AUDIT SHEET' },
    diag: { code: 'DIA-RF-05', title: 'WI-FI COVERAGE & END-TO-END LATENCY TRIAGE REPORT' }
  };
  const meta = docTitles[currentTemplate];
  const d = templateState[currentTemplate];

  const headerBlock = `
    <div class="flex items-start justify-between border-b-2 border-[#0b172a] pb-3 mb-3">
      <div class="flex items-center gap-3.5">
        ${logoHtml}
        <div>
          <div class="text-base font-extrabold tracking-tight text-slate-900 uppercase">${escapeHtml(commonState.companyName)}</div>
          <div class="text-xs text-slate-600 font-medium">${escapeHtml(commonState.companySubtitle)}</div>
        </div>
      </div>
      <div class="text-right font-mono">
        <span class="inline-block bg-[#0d9488] text-white text-[10px] font-bold px-2.5 py-0.5 rounded-none">${meta.code}</span>
        <div class="text-xs font-bold text-slate-900 mt-1">REF: ${escapeHtml(commonState.woNumber)}</div>
        <div class="text-[11px] text-slate-600">DATE: ${escapeHtml(commonState.formDate)}</div>
      </div>
    </div>

    <div class="bg-teal-50 border border-teal-200 px-3.5 py-1.5 mb-3 flex items-center justify-between">
      <span class="text-xs font-extrabold tracking-wide text-[#0b172a] uppercase">${meta.title}</span>
      <span class="font-mono text-[10px] font-bold px-2 py-0.5 rounded-none ${opt.pass ? 'bg-emerald-600 text-white' : 'bg-rose-600 text-white'}">${opt.label}</span>
    </div>

    <table class="w-full border-collapse border border-slate-300 text-xs mb-3">
      <tbody>
        <tr>
          <td class="border border-slate-300 bg-slate-50 font-bold text-slate-700 px-3 py-1.5 w-1/4">Subscriber / Client</td>
          <td class="border border-slate-300 font-semibold text-slate-900 px-3 py-1.5 w-3/4">${escapeHtml(commonState.clientName)}</td>
        </tr>
        <tr>
          <td class="border border-slate-300 bg-slate-50 font-bold text-slate-700 px-3 py-1.5">Installation Site</td>
          <td class="border border-slate-300 text-slate-800 px-3 py-1.5">${escapeHtml(commonState.siteAddress)}</td>
        </tr>
        <tr>
          <td class="border border-slate-300 bg-slate-50 font-bold text-slate-700 px-3 py-1.5">GPS Coordinates</td>
          <td class="border border-slate-300 font-mono text-[11px] text-slate-800 px-3 py-1.5">
            <strong>CPE:</strong> ${geo.sLat.toFixed(6)}, ${geo.sLng.toFixed(6)} &nbsp;|&nbsp;
            <strong>NAP:</strong> ${geo.nLat.toFixed(6)}, ${geo.nLng.toFixed(6)} &nbsp;|&nbsp;
            <strong>ODF Dist:</strong> ${geo.odfToPremisesLosKm.toFixed(2)} km LOS
          </td>
        </tr>
        <tr>
          <td class="border border-slate-300 bg-slate-50 font-bold text-slate-700 px-3 py-1.5">Field Engineer</td>
          <td class="border border-slate-300 text-slate-800 px-3 py-1.5">${escapeHtml(commonState.techName)}</td>
        </tr>
      </tbody>
    </table>
  `;

  let bodyBlock = '';
  if (currentTemplate === 'handover') {
    bodyBlock = `
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">1. IPv4 WAN &amp; Service Provisioning Parameters</div>
        <table class="w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Circuit Type</td>
              <td class="border border-slate-300 px-3 py-1.5 w-1/4">${escapeHtml(d.circuitType)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Bandwidth</td>
              <td class="border border-slate-300 font-bold px-3 py-1.5 w-1/4">${escapeHtml(d.bandwidth)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Usable WAN IP</td>
              <td class="border border-slate-300 font-mono font-semibold px-3 py-1.5">${escapeHtml(d.wanIp)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Subnet Mask</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.wanSubnet)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Gateway</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.wanGateway)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Service VLAN</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.vlanId)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">DNS Resolvers</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5" colspan="3">${escapeHtml(d.dnsServers)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">2. Physical Layer &amp; Optical Telemetry</div>
        <table class="w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Optical RX</td>
              <td class="border border-slate-300 font-mono font-bold px-3 py-1.5 w-1/4">${escapeHtml(d.rxPower)} dBm</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Optical TX</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5 w-1/4">${escapeHtml(d.txPower)} dBm</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">ONT / CPE Serial</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5" colspan="3">${escapeHtml(d.ontSerial)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">3. Acceptance Remarks</div>
        <div class="border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-800">${escapeHtml(d.remarks)}</div>
      </div>
    `;
  } else if (currentTemplate === 'lan') {
    bodyBlock = `
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">1. Switching &amp; VLAN Matrix</div>
        <table class="w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Switch Hardware</td>
              <td class="border border-slate-300 font-semibold px-3 py-1.5 w-1/4">${escapeHtml(d.switchModel)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Mgmt IP</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5 w-1/4">${escapeHtml(d.switchMgmtIp)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">LAN CIDR</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.lanSubnet)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">DHCP Scope</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.dhcpRange)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">VLAN Plan</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5" colspan="3">${escapeHtml(d.vlanList)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Uplink</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.uplinkPort)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">PoE+ Load</td>
              <td class="border border-slate-300 px-3 py-1.5">${escapeHtml(d.poeBudget)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Cabling Test</td>
              <td class="border border-slate-300 font-semibold px-3 py-1.5" colspan="3">${escapeHtml(d.cableCert)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">2. Switching Notes</div>
        <div class="border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-800">${escapeHtml(d.notes)}</div>
      </div>
    `;
  } else if (currentTemplate === 'tags') {
    const count = parseInt(d.tagCount, 10) || 4;
    let cards = '';
    for (let i = 1; i <= count; i++) {
      cards += `
        <div class="border-2 border-dashed border-[#0b172a] p-2.5 bg-slate-50 font-mono text-[10px] space-y-0.5">
          <div class="flex items-center justify-between border-b border-slate-300 pb-0.5">
            <span class="font-extrabold text-slate-900">${escapeHtml(commonState.woNumber)}</span>
            <span class="bg-[#0d9488] text-white px-1.5 py-0.5 text-[9px] font-bold">TAG #${i}</span>
          </div>
          <div><strong>CLIENT:</strong> ${escapeHtml(commonState.clientName)}</div>
          <div><strong>ODF:</strong> ${escapeHtml(d.odfPort)} (${geo.odfToPremisesLosKm.toFixed(2)} km)</div>
          <div><strong>NAP:</strong> ${escapeHtml(d.napBox)} [${geo.nLat.toFixed(5)}, ${geo.nLng.toFixed(5)}]</div>
          <div><strong>CORE:</strong> ${escapeHtml(d.fiberCore)} | Drop: ${geo.napToPremisesMeters}m</div>
        </div>
      `;
    }
    bodyBlock = `
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">Cut-Out Weatherproof Fiber Cable Labels</div>
        <div class="grid grid-cols-2 gap-2">${cards}</div>
      </div>
    `;
  } else if (currentTemplate === 'rack') {
    bodyBlock = `
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">1. IDF / MDF Rack &amp; Power Audit</div>
        <table class="w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Facility Room</td>
              <td class="border border-slate-300 px-3 py-1.5 w-1/4">${escapeHtml(d.rackLocation)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">Rack ID</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5 w-1/4">${escapeHtml(d.cabinetId)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Edge Router</td>
              <td class="border border-slate-300 font-semibold px-3 py-1.5">${escapeHtml(d.routerModel)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Serial #</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.routerSerial)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">UPS Unit</td>
              <td class="border border-slate-300 px-3 py-1.5">${escapeHtml(d.upsModel)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Battery</td>
              <td class="border border-slate-300 px-3 py-1.5">${escapeHtml(d.upsBattery)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Environment</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.tempC)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Grounding</td>
              <td class="border border-slate-300 px-3 py-1.5">${escapeHtml(d.groundingStatus)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">2. Audit Findings</div>
        <div class="border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-800">${escapeHtml(d.auditNotes)}</div>
      </div>
    `;
  } else if (currentTemplate === 'diag') {
    bodyBlock = `
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">1. Wireless RF &amp; Latency Triage</div>
        <table class="w-full border-collapse border border-slate-300 text-xs">
          <tbody>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">2.4 GHz SSID</td>
              <td class="border border-slate-300 px-3 py-1.5 w-1/4">${escapeHtml(d.ssid24)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5 w-1/4">5 GHz SSID</td>
              <td class="border border-slate-300 px-3 py-1.5 w-1/4">${escapeHtml(d.ssid5)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Channels</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.channelPlan)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">RSSI / SNR</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.rssiDbm)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Gateway RTT</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.gatewayPing)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">DNS RTT</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.dnsPing)}</td>
            </tr>
            <tr>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Packet Loss</td>
              <td class="border border-slate-300 font-mono px-3 py-1.5">${escapeHtml(d.packetLoss)}</td>
              <td class="border border-slate-300 bg-slate-50 font-bold px-3 py-1.5">Throughput</td>
              <td class="border border-slate-300 font-mono font-bold px-3 py-1.5">${escapeHtml(d.speedDown)} / ${escapeHtml(d.speedUp)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="mb-3">
        <div class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800 mb-1">2. Diagnostic Verdict</div>
        <div class="border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-800">${escapeHtml(d.triageVerdict)}</div>
      </div>
    `;
  }

  const staticMapBlock = commonState.showMapOnCert !== false
    ? `
      <div class="mb-3">
        <div class="flex items-center justify-between mb-1">
          <span class="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">OSP Site Map &amp; Serving ODF Vector</span>
          <span class="text-[10px] font-mono text-slate-600">${escapeHtml(commonState.odfName || 'ODF-01')}</span>
        </div>
        <div class="border border-slate-300 bg-slate-100 overflow-hidden">
          <img id="a4-static-map-img" alt="Site GPS Map" width="680" height="210" class="w-full h-auto block" style="aspect-ratio:680/210;background:#f1f5f9">
        </div>
      </div>
    ` : '';

  const hasValidSignature = typeof sigDataUrl === 'string' && /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(sigDataUrl.trim());
  const signatureImgHtml = hasValidSignature
    ? `<img src="${sigDataUrl}" alt="Signature" class="h-12 mx-auto object-contain" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'h-12 flex items-center justify-center text-[10px] text-slate-400 italic',textContent:'Awaiting Client Signature'}));">`
    : `<div class="h-12 flex items-center justify-center text-[10px] text-slate-400 italic">Awaiting Client Signature</div>`;

  canvas.innerHTML = `
    <div class="a4-sheet-inner p-6 sm:p-8 flex-1 flex flex-col justify-between">
      <div>${headerBlock}${bodyBlock}${staticMapBlock}</div>
      <div class="mt-3 pt-3 border-t-2 border-[#0b172a] grid grid-cols-12 gap-4 items-end">
        <div class="col-span-5 text-center">
          <div class="h-12 flex items-end justify-center pb-1 italic text-sm text-slate-800">${escapeHtml(commonState.techName)}</div>
          <div class="border-t border-slate-800 pt-1 text-[10px] font-bold uppercase text-slate-700">Prepared By (Field Engineer)</div>
        </div>
        <div class="col-span-5 text-center">
          ${signatureImgHtml}
          <div class="border-t border-slate-800 pt-1 text-[10px] font-bold uppercase text-slate-700">Client Acceptance (Conforme)</div>
        </div>
        <div class="col-span-2 flex flex-col items-center justify-end">
          <div id="doc-qr-box" class="p-1 border border-slate-400 bg-white flex items-center justify-center"></div>
          <span class="text-[8px] font-mono font-bold text-slate-700 mt-1">VERIFY ID</span>
        </div>
      </div>
    </div>
  `;

  if (commonState.showMapOnCert !== false) renderStaticMapToTargetImg('a4-static-map-img');

  try {
    renderVerifyQrInto(document.getElementById('doc-qr-box'));
  } catch (e) {}
}

// SIGNATURE PAD, CLIENT LOCK & PDF EXPORT
let sigPadResizeBound = false;
let sigDrawing = false;
let sigLastPt = null;

function drawSigDataUrlOntoPad(dataUrl) {
  const pad = document.getElementById('sig-pad');
  if (!pad) return;
  const ctx = pad.getContext('2d');

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pad.width, pad.height);
  ctx.restore();

  if (!dataUrl || !/^data:image\/(png|jpeg|jpg|webp);base64,/i.test(dataUrl.trim())) {
    return;
  }

  const img = new Image();
  img.onload = () => {
    if (sigDrawing) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pad.width, pad.height);
    ctx.drawImage(img, 0, 0, pad.width, pad.height);
    ctx.restore();
  };
  img.src = dataUrl;
}

function syncSignatureCanvasSize(preserveExisting = true) {
  const pad = document.getElementById('sig-pad');
  if (!pad || sigDrawing) return;

  pad.style.touchAction = 'none';

  const rect = pad.getBoundingClientRect();
  const cssWidth = Math.round(rect.width || pad.clientWidth);
  const cssHeight = Math.round(rect.height || pad.clientHeight);
  if (cssWidth < 10 || cssHeight < 10) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.max(1, Math.round(cssWidth * dpr));
  const targetH = Math.max(1, Math.round(cssHeight * dpr));

  const snapshot = preserveExisting && sigDataUrl ? sigDataUrl : '';
  const sizeChanged = pad.width !== targetW || pad.height !== targetH;

  if (sizeChanged) {
    pad.width = targetW;
    pad.height = targetH;
  }

  const ctx = pad.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.lineWidth = 2.4 * dpr;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0b172a';

  if (sizeChanged && snapshot) {
    drawSigDataUrlOntoPad(snapshot);
  }
}

function initSignaturePad() {
  const pad = document.getElementById('sig-pad');
  if (!pad) return;

  pad.style.touchAction = 'none';
  syncSignatureCanvasSize(true);
  if (sigDataUrl) {
    drawSigDataUrlOntoPad(sigDataUrl);
  }

  if (!sigPadResizeBound) {
    sigPadResizeBound = true;
    window.addEventListener('resize', () => syncSignatureCanvasSize(true));
  }

  if (pad.dataset.sigBound === '1') return;
  pad.dataset.sigBound = '1';

  const ctx = pad.getContext('2d');

  const getPoint = (e) => {
    const rect = pad.getBoundingClientRect();
    let clientX = e.clientX;
    let clientY = e.clientY;

    if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    } else if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    }

    const scaleX = rect.width > 0 ? pad.width / rect.width : 1;
    const scaleY = rect.height > 0 ? pad.height / rect.height : 1;

    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startStroke = (e) => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.lineWidth = 2.4 * dpr;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b172a';

    const p = getPoint(e);
    sigDrawing = true;
    sigLastPt = p;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.01, p.y + 0.01);
    ctx.stroke();
  };

  const moveStroke = (e) => {
    if (!sigDrawing || !sigLastPt) return;
    if (e.cancelable) e.preventDefault();
    const p = getPoint(e);
    ctx.beginPath();
    ctx.moveTo(sigLastPt.x, sigLastPt.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    sigLastPt = p;
  };

  const endStroke = () => {
    if (!sigDrawing) return;
    sigDrawing = false;
    sigLastPt = null;
    ctx.closePath();
    try {
      sigDataUrl = pad.toDataURL('image/png');
    } catch (_) {}
    renderDocumentPreview();
  };

  if (window.PointerEvent) {
    pad.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.cancelable) e.preventDefault();
      startStroke(e);
    });

    pad.addEventListener('pointermove', (e) => {
      if (!sigDrawing) return;
      moveStroke(e);
    });

    window.addEventListener('pointerup', endStroke);
    window.addEventListener('pointercancel', endStroke);
  } else {
    pad.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      startStroke(e);
    });
    window.addEventListener('mousemove', moveStroke);
    window.addEventListener('mouseup', endStroke);

    pad.addEventListener('touchstart', (e) => {
      if (e.cancelable) e.preventDefault();
      startStroke(e);
    }, { passive: false });
    window.addEventListener('touchmove', moveStroke, { passive: false });
    window.addEventListener('touchend', endStroke);
    window.addEventListener('touchcancel', endStroke);
  }
}

function clearSignature() {
  sigDrawing = false;
  sigLastPt = null;
  const pad = document.getElementById('sig-pad');
  if (pad) {
    const ctx = pad.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pad.width, pad.height);
    ctx.restore();
  }
  sigDataUrl = '';
  renderDocumentPreview();
}

function toggleClientSignOffLock() {
  isClientLocked = !isClientLocked;
  document.querySelectorAll('#doc-form input:not(#sig-pad), #doc-form textarea, #doc-form select').forEach(el => {
    el.disabled = isClientLocked;
  });

  if (premisesMarker && napMarker && odfMarker) {
    [premisesMarker, napMarker, odfMarker].forEach(m => isClientLocked ? m.dragging.disable() : m.dragging.enable());
  }

  const icon = document.getElementById('client-lock-icon');
  const label = document.getElementById('client-lock-label');
  if (icon && label) {
    icon.className = isClientLocked ? 'fa-solid fa-lock text-emerald-600' : 'fa-solid fa-lock-open text-[#0d9488]';
    label.textContent = isClientLocked ? 'Form Locked (Sign-Off Mode)' : 'Lock Form for Client Sign-Off';
  }
}

async function exportToPDF() {
  const sourceCanvas = document.getElementById('printable-canvas');
  if (!sourceCanvas || typeof html2pdf === 'undefined') {
    window.print();
    return;
  }

  const safeWo = (commonState.woNumber || 'Handover').replace(/[^a-zA-Z0-9-_]/g, '_');
  const filename = `${safeWo}_${currentTemplate.toUpperCase()}.pdf`;

  const prevScrollX = window.scrollX;
  const prevScrollY = window.scrollY;
  window.scrollTo(0, 0);

  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:0;top:0;width:748px;background:#ffffff;z-index:99999;pointer-events:none;margin:0;padding:0;overflow:hidden;';
  const clone = document.createElement('div');
  clone.className = 'pdf-render-sheet';
  clone.style.cssText = 'width:748px;max-width:748px;background:#ffffff;color:#0f172a;margin:0;padding:0;box-sizing:border-box;overflow:hidden;';
  clone.innerHTML = sourceCanvas.innerHTML;
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    const origMapImg = sourceCanvas.querySelector('#a4-static-map-img');
    const cloneMapImg = clone.querySelector('#a4-static-map-img');
    if (origMapImg && cloneMapImg && origMapImg.src) {
      cloneMapImg.src = origMapImg.src;
    }
  } catch (e) {}

  try {
    renderVerifyQrInto(clone.querySelector('#doc-qr-box'));
  } catch (e) {}

  await new Promise(r => setTimeout(r, 150));
  try {
    await html2pdf().set({
      margin: [6, 6, 6, 6],
      filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0,
        width: 748,
        windowWidth: 748,
        backgroundColor: '#ffffff'
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all'] }
    }).from(clone).save();
  } finally {
    document.body.removeChild(host);
    window.scrollTo(prevScrollX, prevScrollY);
  }
}