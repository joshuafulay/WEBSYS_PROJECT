/* ==========================================================================
   NETDOCUPRINT — LAYER-3 & OPTICAL FIELD CALCULATORS (JS/CALCULATORS.JS)
   ========================================================================== */

/* ==========================================================================
   FIELD CALCULATORS
   ========================================================================== */

// CIDR & IPV4 SUBNET CALCULATOR
function initCidrSelect() {
  const sel = document.getElementById('calc-cidr');
  if (!sel) return;
  let opts = '';
  for (let i = 8; i <= 32; i++) opts += `<option value="${i}" ${i === 30 ? 'selected' : ''}>/${i}</option>`;
  sel.innerHTML = opts;
}

function applySubnetPreset(ip, cidr) {
  document.getElementById('calc-ip').value = ip;
  document.getElementById('calc-cidr').value = String(cidr);
  runSubnetCalc();
}

function runSubnetCalc() {
  const parts = (document.getElementById('calc-ip')?.value || '').trim().split('.').map(Number);
  const cidr = parseInt(document.getElementById('calc-cidr')?.value || '30', 10);
  if (parts.length !== 4 || parts.some(n => isNaN(n) || n < 0 || n > 255)) return;

  const ipInt = ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
  const maskInt = cidr === 0 ? 0 : ((0xffffffff << (32 - cidr)) >>> 0);
  const netInt = (ipInt & maskInt) >>> 0;
  const bcastInt = (netInt | (~maskInt >>> 0)) >>> 0;
  const toIp = (n) => `${(n >>> 24) & 255}.${(n >>> 16) & 255}.${(n >>> 8) & 255}.${n & 255}`;
  const hosts = cidr >= 31 ? (cidr === 32 ? 1 : 2) : Math.pow(2, 32 - cidr) - 2;

  document.getElementById('res-mask').textContent = toIp(maskInt);
  document.getElementById('res-netid').textContent = toIp(netInt);
  document.getElementById('res-bcast').textContent = toIp(bcastInt);
  document.getElementById('res-range').textContent = `${cidr >= 31 ? toIp(netInt) : toIp(netInt + 1)} - ${cidr >= 31 ? toIp(bcastInt) : toIp(bcastInt - 1)}`;
  document.getElementById('res-hosts').textContent = `${hosts.toLocaleString()} Usable IPs`;
}

// FIBER COLOR CODE LOOKUP (TIA-598-C)
function stepFiberNumber(delta) {
  const input = document.getElementById('fiber-num-input');
  if (!input) return;
  input.value = Math.min(144, Math.max(1, (parseInt(input.value, 10) || 1) + delta));
  runFiberColorLookup();
}

function runFiberColorLookup() {
  const colors = [
    { name: 'Blue', cls: 'bg-blue-500' }, { name: 'Orange', cls: 'bg-orange-500' },
    { name: 'Green', cls: 'bg-emerald-500' }, { name: 'Brown', cls: 'bg-amber-800' },
    { name: 'Slate', cls: 'bg-slate-400' }, { name: 'White', cls: 'bg-white' },
    { name: 'Red', cls: 'bg-red-500' }, { name: 'Black', cls: 'bg-zinc-900' },
    { name: 'Yellow', cls: 'bg-yellow-400' }, { name: 'Violet', cls: 'bg-purple-500' },
    { name: 'Rose', cls: 'bg-pink-400' }, { name: 'Aqua', cls: 'bg-cyan-400' }
  ];
  const n = Math.min(144, Math.max(1, parseInt(document.getElementById('fiber-num-input')?.value || '1', 10) || 1));
  const tIdx = Math.floor((n - 1) / 12) % 12;
  const sIdx = (n - 1) % 12;

  document.getElementById('tube-index-label').textContent = `Buffer Tube #${tIdx + 1} (Cores ${tIdx * 12 + 1}–${tIdx * 12 + 12})`;
  document.getElementById('tube-color-name').textContent = `${colors[tIdx].name} Tube`;
  document.getElementById('tube-swatch').className = `w-5 h-5 rounded-none ${colors[tIdx].cls} border border-slate-300`;

  document.getElementById('strand-index-label').textContent = `Strand Position #${sIdx + 1}`;
  document.getElementById('strand-color-name').textContent = `${colors[sIdx].name} Strand`;
  document.getElementById('strand-swatch').className = `w-5 h-5 rounded-none ${colors[sIdx].cls} border border-slate-300`;
}

// OPTICAL LINK LOSS BUDGET CALCULATOR
function calcLossBudget() {
  const km = parseFloat(document.getElementById('loss-length')?.value || '0') || 0;
  const splices = parseInt(document.getElementById('loss-splices')?.value || '0', 10) || 0;
  const conns = parseInt(document.getElementById('loss-connectors')?.value || '0', 10) || 0;

  const fLoss = km * 0.35, sLoss = splices * 0.1, cLoss = conns * 0.3;
  const total = fLoss + sLoss + cLoss;
  const rem = Math.max(0, 28.0 - total);

  document.getElementById('total-loss-val').textContent = `${total.toFixed(2)} dB`;
  document.getElementById('loss-formula-breakdown').textContent = `${fLoss.toFixed(2)} dB (fiber) + ${sLoss.toFixed(2)} dB (splices) + ${cLoss.toFixed(2)} dB (connectors)`;
  document.getElementById('remaining-budget-text').textContent = total <= 28.0
    ? `${rem.toFixed(2)} dB margin remaining (Class B+ max: 28.0 dB)`
    : `Exceeds 28.0 dB Class B+ budget by ${(total - 28.0).toFixed(2)} dB`;

  const badge = document.getElementById('loss-status-badge');
  if (badge) {
    badge.textContent = total <= 28.0 ? 'PASS (WITHIN 28 dB CLASS B+ BUDGET)' : 'FAIL (EXCEEDS 28 dB LINK BUDGET)';
    badge.className = total <= 28.0
      ? 'inline-block bg-white text-slate-900 px-3.5 py-1.5 rounded-full font-mono font-bold text-xs'
      : 'inline-block bg-rose-600 text-white px-3.5 py-1.5 rounded-full font-mono font-bold text-xs';
  }
}

// HTML ESCAPE UTILITY
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
