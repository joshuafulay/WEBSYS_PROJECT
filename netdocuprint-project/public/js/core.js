/* ==========================================================================
   NETDOCUPRINT — CORE STATE, ROUTING & API/STORAGE SYNC (JS/CORE.JS)
   ========================================================================== */

window.NDP_SCRIPT_VERSION = 'final-v10';

// SHARED HTML ESCAPING HELPER USED BY EVERY SCREEN (STUDIO, RECORDS, MAPS AND OVERVIEW).
// KEEP THIS IN CORE.JS BECAUSE THESE PAGES DO NOT ALL LOAD CALCULATORS.JS.

// SHARED HTML ESCAPING HELPER
function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ==========================================================================
   NETDOCUPRINT — ENTERPRISE FIBER & CIRCUIT COMMISSIONING SUITE
   ========================================================================== */

const API_BASE = '/api';
let apiOnline = false;

/* ==========================================================================
   API CONNECTION  (the Express server serves both the pages and /api)
   ========================================================================== */
// true = the API answered; false = server unreachable (the app then works from this browser's saved data)

// BACKEND API HEALTH & AUTO-RECONNECT
async function resolveApiBase() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(`${API_BASE}/records`, { signal: ctrl.signal });
    clearTimeout(timer);
    return r.ok && Array.isArray(await r.json());
  } catch (e) {
    clearTimeout(timer);
    return false;
  }
}

// Re-checks the server every 15 s, so the badge turns Online as soon as it is started.
function startApiWatcher() {
  setInterval(async () => {
    const ok = await resolveApiBase();
    if (ok && !apiOnline) await loadRecordsFromServer();
    else if (!ok && apiOnline) setBackendStatus(false);
  }, 15000);
}

// Opening a page by double-clicking the file means there is no server behind it
function showFileModeNotice() {
  if (location.protocol !== 'file:' || document.getElementById('file-mode-notice')) return;
  const bar = document.createElement('div');
  bar.id = 'file-mode-notice';
  bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99998;background:#0b172a;color:#fff;padding:10px 16px;font:600 14px "Times New Roman",serif;text-align:center';
  bar.textContent = 'This page was opened as a file, so it cannot reach the database. Start the server (npm start) and open http://localhost:3000';
  document.body.appendChild(bar);
}

const LOCAL_STORAGE_KEY = 'nethandover_records_v1';

/* ==========================================================================
   MULTI-PAGE NAVIGATION  (each screen is its own HTML file)
   ========================================================================== */

// MULTI-PAGE NAVIGATION & DRAFT STATE
const SCREEN_PAGES = {
  home: 'overview.html',
  studio: 'studio.html',
  vault: 'records.html',
  analytics: 'analytics.html',
  tools: 'calculators.html'
};
const PENDING_KEY = 'ndp_pending_action';   // one-shot instruction handed to the next page
const DRAFT_KEY = 'ndp_studio_draft';       // Handover Studio form, kept while moving between pages

const currentPageScreen = () => (document.body && document.body.dataset.screen) || 'home';

function goToScreen(screenName, pending) {
  if (pending) {
    try { sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending)); } catch (e) {}
  }
  window.location.href = SCREEN_PAGES[screenName] || SCREEN_PAGES.home;
}

function takePending() {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) { return null; }
}

let currentTemplate = 'handover';
let savedRecords = [];
let editingRecordId = null;
let isClientLocked = false;
let sigDataUrl = '';
let rxTrendChart = null;
let templateDistChart = null;
let slaSparkChart = null;

// Geocoding & Interactive Map State
let studioMap = null;
let premisesMarker = null;
let napMarker = null;
let odfMarker = null;
let routePolyline = null;
let activeMapPinMode = 'premises';
let geocodeDebounceTimer = null;
let lastGeocodeResults = [];
let mapRenderToken = 0;
const osmTileCache = new Map();

const ODF_PRESETS = {
  btg: { name: 'ODF-BTG-01 (Batangas City Core)', lat: 13.766840, lng: 121.064520 },
  lipa: { name: 'ODF-LPA-02 (Lipa City POP)', lat: 13.941120, lng: 121.162380 },
  sto: { name: 'ODF-STO-03 (Sto. Tomas FPIP)', lat: 14.129450, lng: 121.141220 },
  cal: { name: 'ODF-CAL-04 (Calamba Hub)', lat: 14.211680, lng: 121.165340 }
};

function getTodayFormatted() {
  return new Date()
    .toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
    .toUpperCase()
    .replace(/ /g, '-');
}

function createBlankCommonState() {
  return {
    companyName: '',
    companySubtitle: '',
    companyLogo: '',
    woNumber: '',
    formDate: getTodayFormatted(),
    clientName: '',
    siteAddress: '',
    techName: '',
    siteLat: 13.784512,
    siteLng: 121.074320,
    napLat: 13.785290,
    napLng: 121.073110,
    odfPreset: 'btg',
    odfName: 'ODF-BTG-01 (Batangas City Core)',
    odfLat: 13.766840,
    odfLng: 121.064520,
    showMapOnCert: true
  };
}

function createBlankTemplateState() {
  return {
    handover: {
      circuitType: '',
      bandwidth: '',
      wanIp: '',
      wanSubnet: '',
      wanGateway: '',
      dnsServers: '',
      vlanId: '',
      rxPower: '',
      txPower: '',
      ontSerial: '',
      remarks: ''
    },
    lan: {
      switchModel: '',
      switchMgmtIp: '',
      lanSubnet: '',
      dhcpRange: '',
      vlanList: '',
      uplinkPort: '',
      poeBudget: '',
      cableCert: '',
      notes: ''
    },
    tags: {
      odfPort: '',
      napBox: '',
      splitterRatio: '',
      fiberCore: '',
      dropLength: '',
      routePath: '',
      tagCount: '4'
    },
    rack: {
      rackLocation: '',
      cabinetId: '',
      routerModel: '',
      routerSerial: '',
      upsModel: '',
      upsBattery: '',
      tempC: '',
      groundingStatus: '',
      auditNotes: ''
    },
    diag: {
      ssid24: '',
      ssid5: '',
      channelPlan: '',
      rssiDbm: '',
      gatewayPing: '',
      dnsPing: '',
      packetLoss: '',
      speedDown: '',
      speedUp: '',
      triageVerdict: ''
    }
  };
}

let commonState = createBlankCommonState();
let templateState = createBlankTemplateState();

const TEMPLATE_NAV_CONFIG = {
  handover: { jump04: 'WAN & Optical', title04: '3. WAN & Optical Telemetry', badge04: 'DIA / GPON', jump05: 'Signature', title05: '4. Client Acceptance Signature' },
  lan: { jump04: 'LAN & Switch', title04: '3. LAN & Switching Matrix', badge04: 'L2+ / VLAN', jump05: 'Signature', title05: '4. Client Acceptance Signature' },
  tags: { jump04: 'Fiber Labels', title04: '3. Fiber Drop & ODF Labels', badge04: 'TIA-598-C', jump05: 'Verification', title05: '4. Site Verification Signature' },
  rack: { jump04: 'Rack & Power', title04: '3. CPE, Rack & Power Audit', badge04: 'IDF / UPS', jump05: 'Sign-Off', title05: '4. Facility & Client Sign-Off' },
  diag: { jump04: 'Wi-Fi & Ping', title04: '3. Wi-Fi & Latency Triage', badge04: 'RF / ICMP', jump05: 'Sign-Off', title05: '4. Diagnostic Acceptance Sign-Off' }
};

/* ---- helpers used by the per-page init ---- */

// LOCAL STORAGE & STUDIO DRAFT HELPERS
function loadLocalRecordsNow() {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    const local = raw ? withoutDemoRecords(JSON.parse(raw)) : [];
    savedRecords = ensureDemoRecordsSeeded(local);
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(savedRecords));
  } catch (e) {
    savedRecords = ensureDemoRecordsSeeded([]);
  }
  refreshRecordSelectors();
  renderHomeOverview();
}

// Studio form survives moving to Records / Analytics / Calculators and back (this tab only).
function saveStudioDraft() {
  const draft = { currentTemplate, commonState, templateState, editingRecordId, sigDataUrl };
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (e) {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ ...draft, commonState: { ...commonState, companyLogo: '' } }));
    } catch (err) {}
  }
}

function restoreStudioDraft() {
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (d.commonState) commonState = { ...commonState, ...d.commonState };
    if (d.templateState) {
      Object.keys(templateState).forEach(k => {
        if (d.templateState[k]) templateState[k] = { ...templateState[k], ...d.templateState[k] };
      });
    }
    if (d.currentTemplate && templateState[d.currentTemplate]) currentTemplate = d.currentTemplate;
    editingRecordId = d.editingRecordId || null;
    sigDataUrl = d.sigDataUrl || '';
  } catch (e) {}
}

// Instructions handed over by another page (New Circuit, Open record, Launch template...)
function applyPendingStudioAction() {
  const p = takePending();
  if (!p) return;
  if (p.type === 'template' && p.template) selectTemplate(p.template);
  else if (p.type === 'new') createNewWorkOrder();
  else if (p.type === 'record' && p.id) loadWorkOrderFromDB(p.id);
}

function applyPendingLossSpan() {
  let km = null;
  try { km = sessionStorage.getItem('ndp_loss_span'); sessionStorage.removeItem('ndp_loss_span'); } catch (e) {}
  const input = document.getElementById('loss-length');
  if (km && input) input.value = km;
}

function startNewCircuit() {
  const ok = window.confirm(
    'Start a New Circuit?\n\nThis will open a fresh blank form in Handover Studio and clear any unsaved entries. Continue?'
  );
  if (!ok) return;

  if (currentPageScreen() !== 'studio') {
    goToScreen('studio', { type: 'new' });
    return;
  }
  createNewWorkOrder();
  switchScreen('studio');
}

function setMobileStudioPane(pane) {
  const sidebar = document.getElementById('studio-sidebar');
  const preview = document.getElementById('studio-preview-main');
  const tabEd = document.getElementById('mobile-tab-editor');
  const tabPr = document.getElementById('mobile-tab-preview');
  if (!sidebar || !preview) return;

  if (pane === 'preview') {
    sidebar.classList.add('hidden', 'lg:flex');
    preview.classList.remove('hidden');
    preview.classList.add('flex');
    if (tabPr) tabPr.className = 'active-tab py-2.5 px-3 rounded-none text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5';
    if (tabEd) tabEd.className = 'py-2.5 px-3 rounded-none text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5';
    renderDocumentPreview();
  } else {
    sidebar.classList.remove('hidden');
    preview.classList.add('hidden', 'lg:flex');
    preview.classList.remove('flex');
    if (tabEd) tabEd.className = 'active-tab py-2.5 px-3 rounded-none text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5';
    if (tabPr) tabPr.className = 'py-2.5 px-3 rounded-none text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5';
    setTimeout(() => {
      initStudioMiniMap();
      syncStudioMapMarkers(false);
    }, 60);
  }
}

function syncCommonInputsFromState() {
  const map = {
    'common-company-name': commonState.companyName,
    'common-company-subtitle': commonState.companySubtitle,
    'common-wo-number': commonState.woNumber,
    'common-form-date': commonState.formDate,
    'common-client-name': commonState.clientName,
    'common-site-address': commonState.siteAddress,
    'common-tech-name': commonState.techName,
    'common-site-lat': Number(commonState.siteLat).toFixed(6),
    'common-site-lng': Number(commonState.siteLng).toFixed(6),
    'common-nap-lat': Number(commonState.napLat).toFixed(6),
    'common-nap-lng': Number(commonState.napLng).toFixed(6),
    'common-odf-lat': Number(commonState.odfLat).toFixed(6),
    'common-odf-lng': Number(commonState.odfLng).toFixed(6),
    'odf-preset-select': commonState.odfPreset || 'custom'
  };
  Object.entries(map).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.value = val ?? '';
  });

  const mapToggle = document.getElementById('common-show-map-cert');
  if (mapToggle) mapToggle.checked = commonState.showMapOnCert !== false;

  updateLogoPreviewUI();
  updateDistanceTelemetryUI();
  syncStudioMapMarkers(true);
}

function handleCommonInput(key, value) {
  commonState[key] = value;
  renderDocumentPreview();
}

function handleTemplateInput(key, value) {
  templateState[currentTemplate][key] = value;
  renderDocumentPreview();
}

/* ==========================================================================
   RECORDS VAULT CRUD
   ========================================================================== */

// RECORDS VAULT SEED DATA & CRUD OPERATIONS
const DEFAULT_DEMO_RECORDS = [
  {
    "id": "REC-DEMO-001",
    "updatedAt": "2026-11-20T09:30:00.000Z",
    "template": "handover",
    "common": {
      "companyName": "CALABARZON FIBER NETWORKS",
      "companySubtitle": "Enterprise Core & SDN Provisioning",
      "companyLogo": "",
      "woNumber": "WO-2026-0841",
      "formDate": "20-NOV-2026",
      "clientName": "Batangas Logistics & Cold Storage Corp.",
      "siteAddress": "Diversion Road, Brgy. Alangilan, Batangas City",
      "techName": "Engr. R. Mendoza (NOC Field Ops)",
      "siteLat": 13.784512,
      "siteLng": 121.07432,
      "napLat": 13.78529,
      "napLng": 121.07311,
      "odfPreset": "btg",
      "odfName": "ODF-BTG-01 (Batangas City Core)",
      "odfLat": 13.76684,
      "odfLng": 121.06452,
      "showMapOnCert": true
    },
    "data": {
      "circuitType": "Dedicated Fiber DIA (GPON / Active Ethernet)",
      "bandwidth": "500 Mbps Symmetrical (CIR 1:1)",
      "wanIp": "120.28.142.18",
      "wanSubnet": "255.255.255.252 (/30)",
      "wanGateway": "120.28.142.17",
      "dnsServers": "1.1.1.1, 8.8.8.8",
      "vlanId": "VLAN 412 (Enterprise DIA)",
      "rxPower": "-18.4",
      "txPower": "+2.1",
      "ontSerial": "HWTC-99482A1F",
      "remarks": "BERT & RFC-2544 throughput verified at 99.4% line rate. Optical patch cord dressed and labeled at customer demarcation."
    },
    "signature": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABkCAYAAAA8AQ3AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAFBSURBVHhe7dIxAQAgDMCw+zfdhY8m8JIg7Z4D7J8FsGAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCzsH4V6B/8e8w6BAAAAAElFTkSuQmCC"
  },
  {
    "id": "REC-DEMO-002",
    "updatedAt": "2026-11-21T14:15:00.000Z",
    "template": "lan",
    "common": {
      "companyName": "CALABARZON FIBER NETWORKS",
      "companySubtitle": "Enterprise Core & SDN Provisioning",
      "companyLogo": "",
      "woNumber": "WO-2026-0842",
      "formDate": "21-NOV-2026",
      "clientName": "Lipa Medical & Diagnostic Center",
      "siteAddress": "JP Laurel Highway, Brgy. Mataas na Lupa, Lipa City",
      "techName": "Engr. K. Villanueva (Enterprise Solutions)",
      "siteLat": 13.94621,
      "siteLng": 121.15894,
      "napLat": 13.94558,
      "napLng": 121.15962,
      "odfPreset": "lipa",
      "odfName": "ODF-LPA-02 (Lipa City POP)",
      "odfLat": 13.94112,
      "odfLng": 121.16238,
      "showMapOnCert": true
    },
    "data": {
      "switchModel": "Enterprise L2+ 24-Port PoE+ Managed Switch",
      "switchMgmtIp": "10.24.10.2 /24",
      "lanSubnet": "192.168.10.0/24",
      "dhcpRange": "192.168.10.50 - 192.168.10.220",
      "vlanList": "VLAN 10 (Corp), VLAN 20 (VoIP), VLAN 30 (CCTV), VLAN 99 (Mgmt)",
      "uplinkPort": "SFP+1 -> Core-SW-01 (10G LR)",
      "poeBudget": "142W / 384W Utilized (12 EAP / VoIP)",
      "cableCert": "Fluke DSX-5000 Cat6A Permanent Link — PASS",
      "notes": "Provisioned in central SDN controller. RSTP root guard and loop prevention enabled on all access ports."
    },
    "signature": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABkCAYAAAA8AQ3AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAFBSURBVHhe7dIxAQAgDMCw+zfdhY8m8JIg7Z4D7J8FsGAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCzsH4V6B/8e8w6BAAAAAElFTkSuQmCC"
  },
  {
    "id": "REC-DEMO-003",
    "updatedAt": "2026-11-22T10:20:00.000Z",
    "template": "tags",
    "common": {
      "companyName": "CALABARZON FIBER NETWORKS",
      "companySubtitle": "Outside Plant (OSP) & Fiber Splicing",
      "companyLogo": "",
      "woNumber": "WO-2026-0843",
      "formDate": "22-NOV-2026",
      "clientName": "Tanauan Agri-Processing Hub",
      "siteAddress": "Pres. Jose P. Laurel Hwy, Brgy. Darasa, Tanauan City",
      "techName": "Engr. M. Soriano (OSP Fiber Team)",
      "siteLat": 14.08412,
      "siteLng": 121.14835,
      "napLat": 14.08365,
      "napLng": 121.14791,
      "odfPreset": "sto",
      "odfName": "ODF-STO-03 (Sto. Tomas FPIP)",
      "odfLat": 14.12945,
      "odfLng": 121.14122,
      "showMapOnCert": true
    },
    "data": {
      "odfPort": "ODF-STO-03 / Frame-B / Port-14",
      "napBox": "NAP-TAN-088 (Pole #42)",
      "splitterRatio": "1:8 PLC Optical Splitter (Port 3)",
      "fiberCore": "Buffer Tube #1 (Blue) — Core #4 (Brown)",
      "dropLength": "115 meters (2-Core Fig-8 Drop Cable)",
      "routePath": "Aerial along Meralco Pole #42 -> Riser Conduit -> Ground Floor Telco Room",
      "tagCount": "4"
    },
    "signature": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABkCAYAAAA8AQ3AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAFBSURBVHhe7dIxAQAgDMCw+zfdhY8m8JIg7Z4D7J8FsGAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCzsH4V6B/8e8w6BAAAAAElFTkSuQmCC"
  },
  {
    "id": "REC-DEMO-004",
    "updatedAt": "2026-11-23T16:45:00.000Z",
    "template": "rack",
    "common": {
      "companyName": "CALABARZON FIBER NETWORKS",
      "companySubtitle": "Enterprise Core & SDN Provisioning",
      "companyLogo": "",
      "woNumber": "WO-2026-0844",
      "formDate": "23-NOV-2026",
      "clientName": "First Philippine Industrial Park — Precision Mfg.",
      "siteAddress": "Lot 14 Phase II, FPIP, Sto. Tomas, Batangas",
      "techName": "Engr. J. De Castro (OSP & Infrastructure)",
      "siteLat": 14.13281,
      "siteLng": 121.14569,
      "napLat": 14.13195,
      "napLng": 121.14482,
      "odfPreset": "sto",
      "odfName": "ODF-STO-03 (Sto. Tomas FPIP)",
      "odfLat": 14.12945,
      "odfLng": 121.14122,
      "showMapOnCert": true
    },
    "data": {
      "rackLocation": "2nd Floor Server Room — IDF Cabinet A",
      "cabinetId": "RACK-IDF-01 (42U Enclosed)",
      "routerModel": "10G Enterprise Multi-WAN VPN Gateway",
      "routerSerial": "HFE0892K114",
      "upsModel": "APC Smart-UPS 1500VA LCD (SMT1500RM2U)",
      "upsBattery": "100% Charge — 48 Mins Estimated Runtime",
      "tempC": "21.5 °C (46% RH)",
      "groundingStatus": "Bonded to Main Telecom Ground Busbar (< 1.2 Ohms)",
      "auditNotes": "Dual WAN failover tested and verified. Velcro cable management dressed cleanly."
    },
    "signature": ""
  },
  {
    "id": "REC-DEMO-005",
    "updatedAt": "2026-11-24T11:10:00.000Z",
    "template": "diag",
    "common": {
      "companyName": "CALABARZON FIBER NETWORKS",
      "companySubtitle": "Managed Wi-Fi & RF Engineering",
      "companyLogo": "",
      "woNumber": "WO-2026-0845",
      "formDate": "24-NOV-2026",
      "clientName": "Calamba Executive Suites & BPO Center",
      "siteAddress": "National Highway, Brgy. Real, Calamba City, Laguna",
      "techName": "Engr. A. Bautista (Wireless & NOC Triage)",
      "siteLat": 14.20645,
      "siteLng": 121.15582,
      "napLat": 14.20712,
      "napLng": 121.15641,
      "odfPreset": "cal",
      "odfName": "ODF-CAL-04 (Calamba Hub)",
      "odfLat": 14.21168,
      "odfLng": 121.16534,
      "showMapOnCert": true
    },
    "data": {
      "ssid24": "CalambaExec_Guest (WPA2-PSK)",
      "ssid5": "CalambaExec_Corp_5G (WPA3-Enterprise)",
      "channelPlan": "2.4GHz: Ch 1/6/11 (20MHz) | 5GHz: Ch 36/44/149 (80MHz)",
      "rssiDbm": "-52 dBm / SNR 41 dB (Operations Floor)",
      "gatewayPing": "1.4 ms avg (0.3 ms jitter)",
      "dnsPing": "4.8 ms avg (1.1.1.1)",
      "packetLoss": "0.00% (500 ICMP Echo Packets)",
      "speedDown": "488.6 Mbps",
      "speedUp": "482.1 Mbps",
      "triageVerdict": "PASS — Zero co-channel interference detected; roaming handoff verified < 35 ms across 6 Wi-Fi 6 APs."
    },
    "signature": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAASwAAABkCAYAAAA8AQ3AAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAFBSURBVHhe7dIxAQAgDMCw+zfdhY8m8JIg7Z4D7J8FsGAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCwYC8aCsWAsGAvGgrFgLBgLxoKxYCzsH4V6B/8e8w6BAAAAAElFTkSuQmCC"
  }
];
const isDemoRecord = (r) => !r || typeof r.id !== 'string' || /^REC-SEED-/.test(r.id);
const withoutDemoRecords = (list) => (Array.isArray(list) ? list.filter(r => !isDemoRecord(r)) : []);
function ensureDemoRecordsSeeded(list) {
  const clean = withoutDemoRecords(list);
  const existingIds = new Set(clean.map(r => r.id));
  const missingDemos = DEFAULT_DEMO_RECORDS
    .filter(r => !existingIds.has(r.id))
    .map(r => JSON.parse(JSON.stringify(r)));
  return clean.concat(missingDemos);
}

function setBackendStatus(connected) {
  const dot = document.getElementById('backend-status-dot');
  const text = document.getElementById('backend-status-text');
  apiOnline = !!connected;
  if (!dot || !text) return;
  dot.className = connected ? 'w-2 h-2 rounded-full bg-[#0d9488]' : 'w-2 h-2 rounded-full bg-amber-400';
  text.textContent = connected ? 'NOC Cloud API Online' : 'Local Offline Storage';
}

// Sends records to the API in parallel (best effort; a failed upload just stays in this browser's copy)
function uploadRecords(records) {
  return Promise.all(records.map(rec =>
    fetch(`${API_BASE}/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(rec)
    }).catch(() => null)
  ));
}

async function loadRecordsFromServer() {
  try {
    const res = await fetch(`${API_BASE}/records`);
    if (!res.ok) throw new Error('API offline');
    const data = await res.json();
    savedRecords = withoutDemoRecords(Array.isArray(data) ? data : (data.records || []));

    // Records saved in this browser while the API was offline are uploaded, not lost.
    try {
      const local = withoutDemoRecords(JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || '[]'));
      const known = new Set(savedRecords.map(r => r.id));
      const missing = local.filter(rec => rec && rec.id && !known.has(rec.id));
      await uploadRecords(missing);          // all at once, so moving to another page cannot cut it half-way
      missing.forEach(rec => savedRecords.push(rec));
    } catch (e) {}

    setBackendStatus(true);
    savedRecords = ensureDemoRecordsSeeded(savedRecords);
  } catch (e) {
    try {
      const local = localStorage.getItem(LOCAL_STORAGE_KEY);
      savedRecords = ensureDemoRecordsSeeded(local ? JSON.parse(local) : []);
    } catch (err) {
      savedRecords = ensureDemoRecordsSeeded([]);
    }
    setBackendStatus(false);
  }

  try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(savedRecords)); } catch (e) {}
  refreshRecordSelectors();
  renderHomeOverview();
  const pg = currentPageScreen();
  if (pg === 'vault') renderVaultTable();
  if (pg === 'analytics') renderAnalyticsScreen();
}

async function saveCurrentWorkOrder() {
  const record = {
    id: editingRecordId || `REC-${Date.now()}`,
    updatedAt: new Date().toISOString(),
    template: currentTemplate,
    common: { ...commonState },
    data: { ...templateState[currentTemplate] },
    signature: sigDataUrl
  };

  const idx = savedRecords.findIndex(r => r.id === record.id);
  if (idx >= 0) savedRecords[idx] = record;
  else savedRecords.unshift(record);
  editingRecordId = record.id;

  try {
    const res = await fetch(`${API_BASE}/records`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    });
    setBackendStatus(res.ok);
  } catch (e) {
    setBackendStatus(false);
  }

  try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(savedRecords)); } catch (e) {}
  refreshRecordSelectors();
  renderHomeOverview();
  renderDocumentPreview();
  alert(`Record ${record.common.woNumber} saved.`);
}

async function confirmAndSaveWorkOrder() {
  const confirmBox = document.getElementById('confirm-circuit-checkbox');
  if (confirmBox && !confirmBox.checked) {
    alert('Please check the confirmation box ("I confirm that the circuit details above are verified and correct") before continuing.');
    confirmBox.focus();
    return;
  }

  if (!String(commonState.woNumber || '').trim() || !String(commonState.clientName || '').trim()) {
    alert('Please fill in at least the Work Order # and Client / Subscriber fields before continuing.');
    return;
  }

  const ok = window.confirm(
    `Confirm Circuit Submission?\n\nWork Order: ${commonState.woNumber}\nClient: ${commonState.clientName}\n\nClick OK to confirm and save this circuit.`
  );
  if (!ok) return;

  await saveCurrentWorkOrder();
}

function createNewWorkOrder() {
  editingRecordId = null;
  commonState = createBlankCommonState();
  templateState = createBlankTemplateState();
  const confirmBox = document.getElementById('confirm-circuit-checkbox');
  if (confirmBox) confirmBox.checked = false;
  clearSignature();
  syncCommonInputsFromState();
  selectTemplate(currentTemplate);
  saveStudioDraft();
}

function loadWorkOrderFromDB(id) {
  if (!id) return;
  if (currentPageScreen() !== 'studio') { goToScreen('studio', { type: 'record', id }); return; }
  const rec = savedRecords.find(r => r.id === id);
  if (!rec) return;

  editingRecordId = rec.id;
  commonState = { ...commonState, ...(rec.common || {}) };
  currentTemplate = rec.template || 'handover';
  templateState[currentTemplate] = { ...templateState[currentTemplate], ...(rec.data || {}) };
  sigDataUrl = rec.signature || '';

  syncCommonInputsFromState();
  selectTemplate(currentTemplate);
  switchScreen('studio');
}

async function deleteWorkOrder(id) {
  savedRecords = savedRecords.filter(r => r.id !== id);
  try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(savedRecords)); } catch (e) {}
  try { await fetch(`${API_BASE}/records/${id}`, { method: 'DELETE' }); } catch (e) {}
  refreshRecordSelectors();
  renderVaultTable();
  renderHomeOverview();
}

async function clearAllWorkOrders() {
  if (!confirm('Delete all saved records?')) return;
  savedRecords = [];
  try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify([])); } catch (e) {}
  try { await fetch(`${API_BASE}/records`, { method: 'DELETE' }); } catch (e) {}
  refreshRecordSelectors();
  renderVaultTable();
  renderHomeOverview();
}

function refreshRecordSelectors() {
  const signedCount = savedRecords.filter(r => Boolean(r.signature)).length;
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('nav-record-count', savedRecords.length);
  setTxt('vault-total-count', savedRecords.length);
  setTxt('vault-stat-total', savedRecords.length);
  setTxt('vault-stat-signed', signedCount);
  setTxt('vault-stat-pending', savedRecords.length - signedCount);

  const select = document.getElementById('saved-wo-select');
  if (select) {
    select.innerHTML = `<option value="">-- Load Saved Circuit Record (${savedRecords.length}) --</option>` +
      savedRecords.map(r => {
        const c = r.common || r || {};
        return `<option value="${r.id}">${escapeHtml(c.woNumber || r.id)} — ${escapeHtml(c.clientName || 'Client')}</option>`;
      }).join('');
  }
}

function renderVaultTable() {
  const tbody = document.getElementById('db-table-body');
  if (!tbody) return;

  const q = (document.getElementById('vault-search-input')?.value || '').toLowerCase().trim();
  const typeF = document.getElementById('vault-type-filter')?.value || 'all';
  const statusF = document.getElementById('vault-status-filter')?.value || 'all';

  const filtered = savedRecords.filter(r => {
    const c = r.common || r || {};
    const isSigned = Boolean(r.signature);
    if (typeF !== 'all' && (r.template || 'handover') !== typeF) return false;
    if (statusF === 'signed' && !isSigned) return false;
    if (statusF === 'pending' && isSigned) return false;
    if (q && !`${c.woNumber || ''} ${c.clientName || ''} ${c.siteAddress || ''} ${c.techName || ''}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const label = document.getElementById('vault-filtered-label');
  if (label) label.textContent = `${filtered.length} of ${savedRecords.length}`;

  if (!filtered.length) {
    tbody.innerHTML = savedRecords.length === 0
      ? `<tr><td colspan="6" class="py-8 text-center text-slate-500">No records yet. Create a circuit in the Handover Studio and press Save.</td></tr>`
      : `<tr><td colspan="6" class="py-8 text-center text-slate-500">No matching records found.</td></tr>`;
    return;
  }

  const names = { handover: 'Circuit Handover', lan: 'LAN & Switch', tags: 'Fiber Tag', rack: 'Rack Audit', diag: 'Wi-Fi Triage' };
  tbody.innerHTML = filtered.map(r => {
    const c = r.common || r || {};
    return `
      <tr class="hover:bg-slate-50">
        <td class="py-3.5 px-4 font-mono font-bold text-teal-800 whitespace-nowrap">
          ${escapeHtml(c.woNumber || r.id)}
          <span class="block text-[11px] font-normal text-slate-400">${escapeHtml(c.formDate || '')}</span>
        </td>
        <td class="py-3.5 px-4">
          <div class="font-semibold text-slate-900">${escapeHtml(c.clientName || '')}</div>
          <div class="text-xs text-slate-500">${escapeHtml(c.siteAddress || '')}</div>
        </td>
        <td class="py-3.5 px-4 text-slate-600 text-xs">${escapeHtml(c.techName || '')}</td>
        <td class="py-3.5 px-4 whitespace-nowrap"><span class="bg-slate-100 text-slate-700 px-2.5 py-1 rounded-none text-xs font-medium">${names[r.template] || r.template}</span></td>
        <td class="py-3.5 px-4 whitespace-nowrap">
          ${r.signature
            ? '<span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-none text-xs font-semibold">Signed</span>'
            : '<span class="bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-none text-xs font-semibold">Pending</span>'}
        </td>
        <td class="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
          <button type="button" onclick="loadWorkOrderFromDB('${r.id}')" class="btn-primary text-xs px-3 py-1.5 rounded-none font-semibold cursor-pointer">Open</button>
          <button type="button" onclick="deleteWorkOrder('${r.id}')" class="bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs px-2.5 py-1.5 rounded-none cursor-pointer"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>
    `;
  }).join('');
}

function exportDBToJSON() {
  const blob = new Blob([JSON.stringify(savedRecords, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `netdocuprint_records_${getTodayFormatted()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importDBFromJSON(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (Array.isArray(imported)) {
        savedRecords = imported;
        try { localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(savedRecords)); } catch (err) {}
        refreshRecordSelectors();
        renderVaultTable();
        renderHomeOverview();
        alert(`Imported ${imported.length} records.`);
      }
    } catch (err) { alert('Invalid JSON file.'); }
  };
  reader.readAsText(file);
}
