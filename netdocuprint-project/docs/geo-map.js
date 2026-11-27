/* ==========================================================================
   NETDOCUPRINT — GEOCODING, GPS & INTERACTIVE/STATIC MAPS (JS/GEO-MAP.JS)
   ========================================================================== */

/* ==========================================================================
   GEOCODING (OPENSTREETMAP NOMINATIM), DEVICE GPS & MAP PINNING
   ========================================================================== */

// GEOCODING, AUTOCOMPLETE & DEVICE GPS
function setGeocodeStatus(message, isError = false) {
  const el = document.getElementById('geocode-status-msg');
  if (!el) return;
  if (!message) {
    el.classList.add('hidden');
    return;
  }
  el.textContent = message;
  el.className = `text-[11px] font-mono mt-1 ${isError ? 'text-rose-600' : 'text-teal-800'}`;
  el.classList.remove('hidden');
}

function handleAddressAutocomplete(value) {
  commonState.siteAddress = value;
  renderDocumentPreview();

  clearTimeout(geocodeDebounceTimer);
  const trimmed = value.trim();
  if (trimmed.length < 4) {
    document.getElementById('address-suggestions-dropdown')?.classList.add('hidden');
    return;
  }
  geocodeDebounceTimer = setTimeout(() => fetchAddressSuggestions(trimmed, false), 1100);
}

function triggerAddressSearch() {
  const query = (document.getElementById('common-site-address')?.value || '').trim();
  if (!query) return;
  clearTimeout(geocodeDebounceTimer);
  fetchAddressSuggestions(query, true);
}

async function fetchAddressSuggestions(query, autoSelectFirst = false) {
  setGeocodeStatus('Searching OpenStreetMap Nominatim...');
  let results = [];

  try {
    const proxyRes = await fetch(`${API_BASE}/geocode?q=${encodeURIComponent(query)}`);
    if (proxyRes.ok) results = await proxyRes.json();
    else throw new Error('Proxy unavailable');
  } catch (err) {
    try {
      const osmRes = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=1&q=${encodeURIComponent(query)}`);
      if (osmRes.ok) results = await osmRes.json();
    } catch (e) {
      setGeocodeStatus('Geocoder offline. Click map directly to place GPS pins.', true);
      return;
    }
  }

  lastGeocodeResults = Array.isArray(results) ? results : [];
  if (lastGeocodeResults.length === 0) {
    setGeocodeStatus('No address match found. Try a broader street/city or click map.', true);
    document.getElementById('address-suggestions-dropdown')?.classList.add('hidden');
    return;
  }

  setGeocodeStatus(`Found ${lastGeocodeResults.length} location(s)`);
  if (autoSelectFirst) {
    applyGeocodedResult(0);
    return;
  }

  const dropdown = document.getElementById('address-suggestions-dropdown');
  if (!dropdown) return;
  dropdown.innerHTML = lastGeocodeResults.map((item, idx) => `
    <button type="button" onclick="applyGeocodedResult(${idx})" class="w-full text-left px-3.5 py-2.5 border-b border-slate-100 last:border-b-0 hover:bg-teal-50 transition cursor-pointer block">
      <div class="text-xs font-semibold text-slate-900 leading-snug">${escapeHtml(item.display_name)}</div>
      <div class="text-[11px] font-mono text-teal-800 mt-0.5">GPS: ${parseFloat(item.lat).toFixed(5)}, ${parseFloat(item.lon).toFixed(5)}</div>
    </button>
  `).join('');
  dropdown.classList.remove('hidden');
}

function applyGeocodedResult(index) {
  const item = lastGeocodeResults[index];
  if (!item) return;

  const lat = parseFloat(item.lat);
  const lng = parseFloat(item.lon);

  commonState.siteAddress = item.display_name;
  commonState.siteLat = Number(lat.toFixed(6));
  commonState.siteLng = Number(lng.toFixed(6));

  if (calculateHaversineKm(commonState.siteLat, commonState.siteLng, commonState.napLat, commonState.napLng) > 2.5) {
    commonState.napLat = Number((lat + 0.00072).toFixed(6));
    commonState.napLng = Number((lng - 0.00065).toFixed(6));
  }

  document.getElementById('address-suggestions-dropdown')?.classList.add('hidden');
  setGeocodeStatus(`Pinned: ${commonState.siteLat.toFixed(6)}, ${commonState.siteLng.toFixed(6)}`);
  syncCommonInputsFromState();
  renderDocumentPreview();
}

function useCurrentDeviceGPS() {
  if (!navigator.geolocation) {
    setGeocodeStatus('Geolocation not supported on this device.', true);
    return;
  }

  setGeocodeStatus('Acquiring device GPS fix...');
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const lat = Number(position.coords.latitude.toFixed(6));
      const lng = Number(position.coords.longitude.toFixed(6));

      commonState.siteLat = lat;
      commonState.siteLng = lng;
      commonState.napLat = Number((lat + 0.00068).toFixed(6));
      commonState.napLng = Number((lng - 0.00058).toFixed(6));

      syncCommonInputsFromState();
      renderDocumentPreview();
      setGeocodeStatus(`GPS Locked (${lat}, ${lng}). Fetching address...`);

      try {
        let revData = null;
        try {
          const proxyRes = await fetch(`${API_BASE}/reverse-geocode?lat=${lat}&lon=${lng}`);
          if (proxyRes.ok) revData = await proxyRes.json();
        } catch (e) {}
        if (!revData) {
          const osmRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`);
          if (osmRes.ok) revData = await osmRes.json();
        }
        if (revData && revData.display_name) {
          commonState.siteAddress = revData.display_name;
          syncCommonInputsFromState();
          renderDocumentPreview();
          setGeocodeStatus(`GPS & Address Verified (${lat}, ${lng})`);
        }
      } catch (e) {
        setGeocodeStatus(`GPS Locked (${lat}, ${lng})`);
      }
    },
    (err) => setGeocodeStatus(`GPS Error: ${err.message}`, true),
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

// COORDINATES, ODF PRESETS & ROUTE DISTANCE
function handleCoordinateInput(field, rawValue) {
  const num = parseFloat(rawValue);
  if (isNaN(num)) return;
  commonState[field] = Number(num.toFixed(6));

  if (field === 'odfLat' || field === 'odfLng') {
    commonState.odfPreset = 'custom';
    commonState.odfName = 'Custom Serving ODF';
    const sel = document.getElementById('odf-preset-select');
    if (sel) sel.value = 'custom';
  }
  updateDistanceTelemetryUI();
  syncStudioMapMarkers(true);
  renderDocumentPreview();
}

function applyOdfPreset(presetKey) {
  commonState.odfPreset = presetKey;
  if (ODF_PRESETS[presetKey]) {
    commonState.odfName = ODF_PRESETS[presetKey].name;
    commonState.odfLat = ODF_PRESETS[presetKey].lat;
    commonState.odfLng = ODF_PRESETS[presetKey].lng;
    syncCommonInputsFromState();
    renderDocumentPreview();
  }
}

function setActiveMapPinMode(mode) {
  activeMapPinMode = mode;
  ['premises', 'nap', 'odf'].forEach(m => {
    const btn = document.getElementById(`pin-mode-${m}`);
    if (!btn) return;
    btn.className = m === mode
      ? 'active-pin px-2.5 py-1 text-xs font-bold cursor-pointer'
      : 'px-2.5 py-1 text-xs font-semibold cursor-pointer';
  });
}

function calculateHaversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function computeNetworkGeoMetrics() {
  const sLat = Number(commonState.siteLat) || 13.784512;
  const sLng = Number(commonState.siteLng) || 121.074320;
  const nLat = Number(commonState.napLat) || 13.785290;
  const nLng = Number(commonState.napLng) || 121.073110;
  const oLat = Number(commonState.odfLat) || 13.766840;
  const oLng = Number(commonState.odfLng) || 121.064520;

  const odfToPremisesLosKm = calculateHaversineKm(oLat, oLng, sLat, sLng);
  const odfToNapKm = calculateHaversineKm(oLat, oLng, nLat, nLng);
  const napToPremisesKm = calculateHaversineKm(nLat, nLng, sLat, sLng);
  const routedFiberKm = (odfToNapKm + napToPremisesKm) * 1.22;

  return {
    sLat, sLng, nLat, nLng, oLat, oLng,
    odfToPremisesLosKm,
    napToPremisesMeters: Math.round(napToPremisesKm * 1000),
    routedFiberKm
  };
}

function updateDistanceTelemetryUI() {
  const m = computeNetworkGeoMetrics();
  const odfEl = document.getElementById('studio-odf-dist');
  const napEl = document.getElementById('studio-nap-dist');
  if (odfEl) odfEl.textContent = `${m.odfToPremisesLosKm.toFixed(2)} km (${m.routedFiberKm.toFixed(2)} km route)`;
  if (napEl) napEl.textContent = `${m.napToPremisesMeters} m`;
}

function sendRouteDistanceToLossCalc() {
  const m = computeNetworkGeoMetrics();
  const km = m.routedFiberKm.toFixed(2);
  const spanInput = document.getElementById('loss-length');
  if (spanInput) {            // ALREADY ON THE CALCULATORS PAGE
    spanInput.value = km;
    calcLossBudget();
    return;
  }
  try { sessionStorage.setItem('ndp_loss_span', km); } catch (e) {}
  goToScreen('tools');
}

// INTERACTIVE LEAFLET STUDIO MAP
function initStudioMiniMap() {
  try {
    const mapEl = document.getElementById('studio-mini-map');
    if (!mapEl || typeof L === 'undefined') return;

    if (studioMap) {
      studioMap.invalidateSize();
      return;
    }

    const m = computeNetworkGeoMetrics();
    studioMap = L.map('studio-mini-map', { center: [m.sLat, m.sLng], zoom: 16 });

    // PRIMARY BASEMAP: THIS APP'S OWN /API/TILES ROUTE (CACHED OPENSTREETMAP TILES).
    // IF THE API IS OFFLINE (E.G. PAGE OPENED AS A FILE), FALL BACK TO ESRI'S PUBLIC STREET MAP.
    const ESRI_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
    const baseLayer = L.tileLayer(`${API_BASE}/tiles/{z}/{x}/{y}.png`, {
      maxZoom: 19,
      crossOrigin: true,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(studioMap);
    let usedTileFallback = false;
    baseLayer.on('tileerror', () => {
      if (usedTileFallback) return;
      usedTileFallback = true;
      baseLayer.setUrl(ESRI_URL);
      studioMap.attributionControl.addAttribution('Tiles &copy; Esri');
    });

    const makeIcon = (bg, label) => L.divIcon({
      className: '',
      html: `<div class="gps-pin-badge" style="background:${bg};width:26px;height:26px;">${label}</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    premisesMarker = L.marker([m.sLat, m.sLng], { draggable: !isClientLocked, icon: makeIcon('#0d9488', 'CPE') }).addTo(studioMap);
    napMarker = L.marker([m.nLat, m.nLng], { draggable: !isClientLocked, icon: makeIcon('#10b981', 'NAP') }).addTo(studioMap);
    odfMarker = L.marker([m.oLat, m.oLng], { draggable: !isClientLocked, icon: makeIcon('#0284c7', 'ODF') }).addTo(studioMap);

    routePolyline = L.polyline([[m.oLat, m.oLng], [m.nLat, m.nLng], [m.sLat, m.sLng]], {
      color: '#0d9488',
      weight: 3,
      dashArray: '6, 5'
    }).addTo(studioMap);

    premisesMarker.on('dragend', (e) => {
      const pos = e.target.getLatLng();
      commonState.siteLat = Number(pos.lat.toFixed(6));
      commonState.siteLng = Number(pos.lng.toFixed(6));
      syncCommonInputsFromState();
      renderDocumentPreview();
    });

    napMarker.on('dragend', (e) => {
      const pos = e.target.getLatLng();
      commonState.napLat = Number(pos.lat.toFixed(6));
      commonState.napLng = Number(pos.lng.toFixed(6));
      syncCommonInputsFromState();
      renderDocumentPreview();
    });

    odfMarker.on('dragend', (e) => {
      const pos = e.target.getLatLng();
      commonState.odfLat = Number(pos.lat.toFixed(6));
      commonState.odfLng = Number(pos.lng.toFixed(6));
      commonState.odfPreset = 'custom';
      commonState.odfName = 'Custom Serving ODF';
      syncCommonInputsFromState();
      renderDocumentPreview();
    });

    studioMap.on('click', (e) => {
      if (isClientLocked) return;
      const lat = Number(e.latlng.lat.toFixed(6));
      const lng = Number(e.latlng.lng.toFixed(6));
      if (activeMapPinMode === 'premises') { commonState.siteLat = lat; commonState.siteLng = lng; }
      else if (activeMapPinMode === 'nap') { commonState.napLat = lat; commonState.napLng = lng; }
      else if (activeMapPinMode === 'odf') {
        commonState.odfLat = lat; commonState.odfLng = lng;
        commonState.odfPreset = 'custom'; commonState.odfName = 'Custom Serving ODF';
      }
      syncCommonInputsFromState();
      renderDocumentPreview();
    });

    let staticMapTimer = null;
    studioMap.on('moveend', () => {
      clearTimeout(staticMapTimer);
      staticMapTimer = setTimeout(() => {
        if (commonState.showMapOnCert !== false && document.getElementById('a4-static-map-img')) {
          renderStaticMapToTargetImg('a4-static-map-img');
        }
      }, 250);
    });

    syncStudioMapMarkers(true);
  } catch (err) {
    console.warn('Map initialization skipped:', err);
  }
}

function syncStudioMapMarkers(recenter = false) {
  if (!studioMap || !premisesMarker || !napMarker || !odfMarker || !routePolyline) return;
  const m = computeNetworkGeoMetrics();

  premisesMarker.setLatLng([m.sLat, m.sLng]);
  napMarker.setLatLng([m.nLat, m.nLng]);
  odfMarker.setLatLng([m.oLat, m.oLng]);
  routePolyline.setLatLngs([[m.oLat, m.oLng], [m.nLat, m.nLng], [m.sLat, m.sLng]]);

  if (recenter) {
    const points = [[m.sLat, m.sLng], [m.nLat, m.nLng], [m.oLat, m.oLng]];
    studioMap.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 16 });
  }
}

/* ==========================================================================
   STATIC SITE MAP COMPOSITOR FOR A4 CERTIFICATE
   ========================================================================== */

// STATIC CERTIFICATE MAP COMPOSITOR
function latLngToWorldPixel(lat, lng, zoom) {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.max(-0.9999, Math.min(0.9999, Math.sin((lat * Math.PI) / 180)));
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function loadOsmTileImage(z, x, y) {
  const maxTile = Math.pow(2, z);
  const wrappedX = ((x % maxTile) + maxTile) % maxTile;
  if (y < 0 || y >= maxTile) return Promise.resolve(null);
  const key = `${z}/${wrappedX}/${y}`;
  if (osmTileCache.has(key)) return Promise.resolve(osmTileCache.get(key));

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => { osmTileCache.set(key, img); resolve(img); };
    img.onerror = () => {
      // API OFFLINE: TRY ESRI'S PUBLIC STREET MAP INSTEAD
      const alt = new Image();
      alt.crossOrigin = 'anonymous';
      alt.onload = () => { osmTileCache.set(key, alt); resolve(alt); };
      alt.onerror = () => resolve(null);
      alt.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${wrappedX}`;
    };
    img.src = `${API_BASE}/tiles/${z}/${wrappedX}/${y}.png`;
  });
}

async function renderStaticMapToTargetImg(imgElementId) {
  const targetImg = document.getElementById(imgElementId);
  if (!targetImg) return;

  const token = ++mapRenderToken;
  const m = computeNetworkGeoMetrics();
  const W = 680, H = 210;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');

  // ALWAYS SHOW ALL THREE POINTS (PREMISES/CPE, NAP AND ODF).
  const pts = [[m.sLat, m.sLng], [m.nLat, m.nLng], [m.oLat, m.oLng]];

  const PAD_X = 34, PAD_TOP = 44, PAD_BOTTOM = 26;
  const fitsView = (z, cx, cy) => pts.every(([la, ln]) => {
    const p = latLngToWorldPixel(la, ln, z);
    const x = p.x - (cx - W / 2), y = p.y - (cy - H / 2);
    return x >= PAD_X && x <= W - PAD_X && y >= PAD_TOP && y <= H - PAD_BOTTOM;
  });

  let zoom = null, left = 0, top = 0;

  // 1) SAME VIEW AS THE LIVE MAP: REUSE ITS CENTER + ZOOM WHEN ALL THREE POINTS ARE INSIDE IT.
  try {
    const mapEl = document.getElementById('studio-mini-map');
    if (studioMap && mapEl && mapEl.offsetWidth > 0) {
      const lz = Math.round(studioMap.getZoom());
      const lc = studioMap.getCenter();
      const cw = latLngToWorldPixel(lc.lat, lc.lng, lz);
      if (fitsView(lz, cw.x, cw.y)) {
        zoom = lz;
        left = cw.x - W / 2;
        top = cw.y - H / 2;
      }
    }
  } catch (e) { /* FALL THROUGH TO AUTO-FIT */ }

  // 2) OTHERWISE AUTO-FIT: HIGHEST ZOOM WHERE PREMISES, NAP AND ODF ALL FIT.
  if (zoom === null) {
    zoom = 17;
    for (let z = 17; z >= 8; z--) {
      const px = pts.map(([la, ln]) => latLngToWorldPixel(la, ln, z));
      const w = Math.max(...px.map(p => p.x)) - Math.min(...px.map(p => p.x));
      const h = Math.max(...px.map(p => p.y)) - Math.min(...px.map(p => p.y));
      zoom = z;
      if (w <= W - 2 * PAD_X && h <= H - PAD_TOP - PAD_BOTTOM) break;
    }
    const wp = pts.map(([la, ln]) => latLngToWorldPixel(la, ln, zoom));
    const cx = (Math.min(...wp.map(p => p.x)) + Math.max(...wp.map(p => p.x))) / 2;
    const cy = (Math.min(...wp.map(p => p.y)) + Math.max(...wp.map(p => p.y))) / 2;
    left = cx - W / 2;
    top = cy - H / 2 - (PAD_TOP - PAD_BOTTOM) / 2;
  }

  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);

  const promises = [];
  for (let tx = Math.floor(left / 256); tx <= Math.floor((left + W) / 256); tx++) {
    for (let ty = Math.floor(top / 256); ty <= Math.floor((top + H) / 256); ty++) {
      promises.push(loadOsmTileImage(zoom, tx, ty).then(img => ({ img, tx, ty })));
    }
  }

  const tiles = await Promise.all(promises);
  if (token !== mapRenderToken) return;

  tiles.forEach(({ img, tx, ty }) => {
    if (img) ctx.drawImage(img, Math.round(tx * 256 - left), Math.round(ty * 256 - top), 256, 256);
  });

  const toPt = (lat, lng) => {
    const p = latLngToWorldPixel(lat, lng, zoom);
    return { x: p.x - left, y: p.y - top };
  };

  const ptPrem = toPt(m.sLat, m.sLng);
  const ptNap = toPt(m.nLat, m.nLng);
  const ptOdf = toPt(m.oLat, m.oLng);

  // FIBER ROUTE ODF -> NAP -> PREMISES
  ctx.save();
  ctx.strokeStyle = '#0d9488';
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(ptOdf.x, ptOdf.y);
  ctx.lineTo(ptNap.x, ptNap.y);
  ctx.lineTo(ptPrem.x, ptPrem.y);
  ctx.stroke();
  ctx.restore();

  // PINS FIRST, LABELS SECOND (SO LABELS ARE NEVER HIDDEN UNDER A PIN)
  const pins = [
    { pt: ptOdf,  fill: '#0284c7', label: `ODF: ${m.oLat.toFixed(5)}, ${m.oLng.toFixed(5)}` },
    { pt: ptNap,  fill: '#10b981', label: `NAP: ${m.nLat.toFixed(5)}, ${m.nLng.toFixed(5)} (${m.napToPremisesMeters}m)` },
    { pt: ptPrem, fill: '#0d9488', label: `CPE: ${m.sLat.toFixed(5)}, ${m.sLng.toFixed(5)}` }
  ];

  pins.forEach(({ pt, fill }) => {
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 7.5, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
  });

  ctx.font = 'bold 11px "Times New Roman", Times, serif';
  const placed = [];
  const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  const hudH = 30; // TOP STRIP RESERVED FOR THE DISTANCE BAR

  pins.forEach(({ pt, label }) => {
    const w = ctx.measureText(label).width + 12, h = 18;
    // PREFER RIGHT OF THE PIN; FLIP TO THE LEFT IF IT WOULD RUN OFF THE MAP
    let x = pt.x + 11;
    if (x + w > W - 4) x = pt.x - 11 - w;
    x = Math.max(4, Math.min(x, W - w - 4));
    let y = pt.y - h / 2;
    y = Math.max(hudH, Math.min(y, H - h - 4));
    // NUDGE DOWN (THEN UP) UNTIL THE LABEL DOES NOT COLLIDE WITH ANOTHER LABEL
    for (let tries = 0; tries < 8; tries++) {
      const rect = { x, y, w, h };
      if (!placed.some(r => overlaps(rect, r))) break;
      const down = y + h + 2;
      y = down + h <= H - 2 ? down : Math.max(hudH, y - (h + 2) * (tries + 1));
    }
    placed.push({ x, y, w, h });
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x + 6, y + 12.5);
  });

  const hud = `ODF DISTANCE: ${m.odfToPremisesLosKm.toFixed(2)} km LOS / ${m.routedFiberKm.toFixed(2)} km ROUTED | DROP: ${m.napToPremisesMeters} m`;
  ctx.font = 'bold 11px "Times New Roman", Times, serif';
  ctx.fillStyle = 'rgba(11, 23, 42, 0.92)';
  ctx.fillRect(8, 8, ctx.measureText(hud).width + 16, 20);
  ctx.fillStyle = '#5eead4';
  ctx.fillText(hud, 16, 21.5);

  try { targetImg.src = c.toDataURL('image/png'); } catch (e) {}
}
