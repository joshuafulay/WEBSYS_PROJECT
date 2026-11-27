/* ==========================================================================
   NETDOCUPRINT — OVERVIEW, RECORDS VAULT & ANALYTICS UI (JS/RECORDS-UI.JS)
   ========================================================================== */

/* ==========================================================================
   HOME OVERVIEW & DYNAMIC FIELDS
   ========================================================================== */

// HOME OVERVIEW KPI & RECENT RECORDS
function renderHomeOverview() {
  const total = savedRecords.length;
  const signed = savedRecords.filter(r => Boolean(r.signature)).length;
  const signoffRate = total > 0 ? Math.round((signed / total) * 100) : 0;

  const rxValues = [];
  let passCount = 0;
  savedRecords.forEach(r => {
    const val = parseFloat(r.data?.rxPower);
    if (r.template === 'handover' && !isNaN(val)) {
      rxValues.push(val);
      if (val >= -25.0 && val <= -8.0) passCount++;
    }
  });

  const meanRx = rxValues.length ? rxValues.reduce((a, b) => a + b, 0) / rxValues.length : null;
  const passRate = rxValues.length ? Math.round((passCount / rxValues.length) * 100) : null;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('home-kpi-total', total);
  setTxt('home-kpi-signed', total > 0 ? `${signoffRate}%` : '—');
  setTxt('home-kpi-rx', meanRx !== null ? `${meanRx.toFixed(1)} dBm` : '—');
  setTxt('home-kpi-passrate', passRate !== null ? `${passRate}%` : '—');

  const tbody = document.getElementById('home-recent-tbody');
  if (!tbody) return;
  const recent = savedRecords.slice(0, 5);
  if (!recent.length) {
    tbody.innerHTML = `<tr><td colspan="4" class="py-6 text-center text-slate-500">No records yet. Click "Launch Handover Studio" to create one.</td></tr>`;
    return;
  }

  tbody.innerHTML = recent.map(r => {
    const c = r.common || r || {};
    return `
      <tr class="hover:bg-slate-50">
        <td class="py-3 px-3.5 font-mono font-bold text-teal-800 whitespace-nowrap">
          ${escapeHtml(c.woNumber || r.id)}
          <span class="block text-[10px] font-normal text-slate-400">${escapeHtml(c.formDate || '')}</span>
        </td>
        <td class="py-3 px-3.5">
          <div class="font-semibold text-slate-900">${escapeHtml(c.clientName || 'Unnamed Client')}</div>
          <div class="text-[11px] text-slate-500">${escapeHtml(c.siteAddress || '')}</div>
        </td>
        <td class="py-3 px-3.5 whitespace-nowrap">
          ${r.signature
            ? '<span class="inline-flex items-center gap-1 bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 rounded-none text-[11px] font-semibold">Signed</span>'
            : '<span class="inline-flex items-center gap-1 bg-amber-50 text-amber-700 border border-amber-200 px-2.5 py-0.5 rounded-none text-[11px] font-semibold">Pending</span>'}
        </td>
        <td class="py-3 px-3.5 text-right">
          <button type="button" onclick="loadWorkOrderFromDB('${r.id}')" class="btn-primary text-xs font-semibold px-3.5 py-1.5 rounded-none cursor-pointer">
            Open
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

/* ==========================================================================
   ANALYTICS CHARTS
   ========================================================================== */

// ANALYTICS METRICS, CHARTS & CSV EXPORT
function renderAnalyticsScreen() {
  const total = savedRecords.length;
  const signed = savedRecords.filter(r => Boolean(r.signature)).length;
  const pending = total - signed;

  const rxValues = [], labels = [];
  const byTemplate = { handover: 0, lan: 0, tags: 0, rack: 0, diag: 0 };

  savedRecords.forEach(r => {
    if (byTemplate[r.template] !== undefined) byTemplate[r.template]++;
    const val = parseFloat(r.data?.rxPower);
    if (r.template === 'handover' && !isNaN(val)) {
      rxValues.push(val);
      labels.push((r.common || r).woNumber || r.id);
    }
  });

  const hasRx = rxValues.length > 0;
  const meanRx = hasRx ? rxValues.reduce((a, b) => a + b, 0) / rxValues.length : null;
  const headroom = hasRx ? (28.0 + meanRx).toFixed(1) : null;
  const rate = total > 0 ? Math.round((signed / total) * 100) : 0;

  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('kpi-total', total);
  setTxt('kpi-rx', hasRx ? `${meanRx.toFixed(1)} dBm` : '—');
  setTxt('kpi-signed', signed);
  setTxt('kpi-pending', pending);
  setTxt('kpi-signed-mini', `${signed} docs`);
  setTxt('kpi-pending-mini', `${pending} docs`);
  setTxt('kpi-signoff-rate', `${rate}%`);
  setTxt('kpi-signoff-sub', `${signed} of ${total} records signed`);
  setTxt('kpi-headroom-val', hasRx ? `${headroom >= 0 ? '+' : ''}${headroom} dB` : '—');

  const hCount = byTemplate.handover;
  const iCount = byTemplate.lan + byTemplate.rack;
  const fCount = byTemplate.tags + byTemplate.diag;
  setTxt('kpi-handover-count', hCount);
  setTxt('kpi-lan-count', byTemplate.lan);
  setTxt('kpi-other-count', byTemplate.tags + byTemplate.rack + byTemplate.diag);
  setTxt('gauge-center-val', total);
  setTxt('legend-handover-val', hCount);
  setTxt('legend-infra-val', iCount);
  setTxt('legend-field-val', fCount);

  const barS = document.getElementById('bar-signed-seg');
  const barP = document.getElementById('bar-pending-seg');
  if (barS && barP) {
    const sPct = total > 0 ? rate : 50;
    barS.style.width = `${Math.max(22, sPct)}%`;
    barP.style.width = `${Math.max(22, 100 - sPct)}%`;
    setTxt('bar-signed-label', `Signed (${total > 0 ? sPct : 0}%)`);
    setTxt('bar-pending-label', `Pending (${total > 0 ? 100 - sPct : 0}%)`);
  }

  try {
    if (rxTrendChart) rxTrendChart.destroy();
    if (templateDistChart) templateDistChart.destroy();
    if (slaSparkChart) slaSparkChart.destroy();

    const ctx1 = document.getElementById('chart-rx-trend');
    if (ctx1 && typeof Chart !== 'undefined') {
      rxTrendChart = new Chart(ctx1, {
        type: 'line',
        data: {
          labels,
          datasets: [{
            data: rxValues,
            borderColor: '#0d9488',
            backgroundColor: 'rgba(13, 148, 136, 0.14)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.35
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { suggestedMin: -26, suggestedMax: -12 } } }
      });
    }

    const ctx2 = document.getElementById('chart-template-dist');
    if (ctx2 && typeof Chart !== 'undefined') {
      const hasData = hCount + iCount + fCount > 0;
      templateDistChart = new Chart(ctx2, {
        type: 'doughnut',
        data: {
          labels: ['Handover', 'LAN/Rack', 'Tags/RF'],
          datasets: [{
            data: hasData ? [hCount, iCount, fCount] : [1, 1, 1],
            backgroundColor: hasData ? ['#0d9488', '#0ea5e9', '#f59e0b'] : ['#e2e8f0', '#e2e8f0', '#e2e8f0'],
            borderWidth: 0
          }]
        },
        options: { responsive: true, maintainAspectRatio: false, rotation: -90, circumference: 180, cutout: '75%', plugins: { legend: { display: false } } }
      });
    }

    const ctx3 = document.getElementById('chart-sla-spark');
    if (ctx3 && typeof Chart !== 'undefined') {
      slaSparkChart = new Chart(ctx3, {
        type: 'line',
        data: {
          labels,
          datasets: [{
            data: rxValues.map(v => Number((28 + v).toFixed(1))),
            borderColor: '#5eead4',
            backgroundColor: 'rgba(94, 234, 212, 0.15)',
            borderWidth: 2.5,
            fill: true,
            tension: 0.35
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { ticks: { color: '#cbd5e1' }, grid: { color: 'rgba(255,255,255,0.1)' } },
            x: { ticks: { color: '#cbd5e1' }, grid: { display: false } }
          }
        }
      });
    }
  } catch (err) {
    console.warn('Chart rendering skipped:', err);
  }
}

function exportSummaryCSV() {
  const rows = [['WorkOrder', 'Date', 'Client', 'Lat', 'Lng', 'Template', 'Signed']];
  savedRecords.forEach(r => {
    const c = r.common || r || {};
    rows.push([c.woNumber || r.id, c.formDate || '', `"${(c.clientName || '').replace(/"/g, '""')}"`, c.siteLat || '', c.siteLng || '', r.template || 'handover', r.signature ? 'YES' : 'NO']);
  });
  const blob = new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `netdocuprint_audit_report_${getTodayFormatted()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
