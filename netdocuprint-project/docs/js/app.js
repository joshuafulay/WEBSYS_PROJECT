/* ==========================================================================
   NETDOCUPRINT — APPLICATION BOOTSTRAPPER (JS/APP.JS)
   ========================================================================== */

/* Marks the current page's tab as active in the top and bottom navigation */
function highlightActiveNav() {
  const ids = { home: 'home', studio: 'studio', vault: 'vault', analytics: 'analytics', tools: 'tools' };
  const current = ids[currentPageScreen()] || 'home';
  Object.keys(ids).forEach((key) => {
    const isActive = key === current;
    const top = document.getElementById('nav-' + key);
    if (top) {
      top.classList.remove('font-semibold', 'font-medium', 'text-[#0d9488]', 'text-slate-600', 'border-[#0d9488]', 'border-transparent');
      top.classList.add(...(isActive
        ? ['font-semibold', 'text-[#0d9488]', 'border-[#0d9488]']
        : ['font-medium', 'text-slate-600', 'border-transparent']));
      if (isActive) top.setAttribute('aria-current', 'page'); else top.removeAttribute('aria-current');
    }
    const bottom = document.getElementById('mnav-' + key);
    if (bottom) {
      bottom.classList.remove('font-bold', 'font-medium', 'text-[#0d9488]', 'text-slate-600');
      bottom.classList.add(...(isActive ? ['font-bold', 'text-[#0d9488]'] : ['font-medium', 'text-slate-600']));
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  const page = currentPageScreen();

  highlightActiveNav();

  showFileModeNotice();

  try {
    if (typeof Chart !== 'undefined' && Chart.defaults) {
      Chart.defaults.font.family = '"Times New Roman", Times, Georgia, serif';
    }

    loadLocalRecordsNow();

    if (page === 'studio') {
      restoreStudioDraft();
      syncCommonInputsFromState();
      initSignaturePad();
      initFormScrollSpy();
      updateDistanceTelemetryUI();
      selectTemplate(currentTemplate);
    }

    if (page === 'tools') {
      initCidrSelect();
      runSubnetCalc();
      runFiberColorLookup();
      applyPendingLossSpan();
      calcLossBudget();
    }
  } catch (err) {
    console.error('Initialization warning:', err);
  }

  try { await loadRecordsFromServer(); } catch (err) { console.error('Records load warning:', err); }

  try {
    if (page === 'studio') {
      applyPendingStudioAction();
      initSignaturePad();
    }
    startApiWatcher();
    switchScreen(page);
  } catch (err) {
    console.error('Initialization warning:', err);
  }

  document.addEventListener('click', (e) => {
    const dropdown = document.getElementById('address-suggestions-dropdown');
    const addrInput = document.getElementById('common-site-address');
    if (dropdown && !dropdown.contains(e.target) && e.target !== addrInput) {
      dropdown.classList.add('hidden');
    }
  });
});

(() => {
  if (typeof switchScreen !== 'undefined') window.switchScreen = switchScreen;
  if (typeof startNewCircuit !== 'undefined') window.startNewCircuit = startNewCircuit;
  if (typeof createNewWorkOrder !== 'undefined') window.createNewWorkOrder = createNewWorkOrder;
  if (typeof launchTemplateFromHome !== 'undefined') window.launchTemplateFromHome = launchTemplateFromHome;
  if (typeof setMobileStudioPane !== 'undefined') window.setMobileStudioPane = setMobileStudioPane;
  if (typeof selectTemplate !== 'undefined') window.selectTemplate = selectTemplate;
  if (typeof jumpToFormSection !== 'undefined') window.jumpToFormSection = jumpToFormSection;
  if (typeof handleLogoUpload !== 'undefined') window.handleLogoUpload = handleLogoUpload;
  if (typeof removeLogo !== 'undefined') window.removeLogo = removeLogo;
  if (typeof handleCommonInput !== 'undefined') window.handleCommonInput = handleCommonInput;
  if (typeof handleTemplateInput !== 'undefined') window.handleTemplateInput = handleTemplateInput;
  if (typeof handleAddressAutocomplete !== 'undefined') window.handleAddressAutocomplete = handleAddressAutocomplete;
  if (typeof triggerAddressSearch !== 'undefined') window.triggerAddressSearch = triggerAddressSearch;
  if (typeof applyGeocodedResult !== 'undefined') window.applyGeocodedResult = applyGeocodedResult;
  if (typeof useCurrentDeviceGPS !== 'undefined') window.useCurrentDeviceGPS = useCurrentDeviceGPS;
  if (typeof handleCoordinateInput !== 'undefined') window.handleCoordinateInput = handleCoordinateInput;
  if (typeof applyOdfPreset !== 'undefined') window.applyOdfPreset = applyOdfPreset;
  if (typeof setActiveMapPinMode !== 'undefined') window.setActiveMapPinMode = setActiveMapPinMode;
  if (typeof sendRouteDistanceToLossCalc !== 'undefined') window.sendRouteDistanceToLossCalc = sendRouteDistanceToLossCalc;
  if (typeof initSignaturePad !== 'undefined') window.initSignaturePad = initSignaturePad;
  if (typeof drawSigDataUrlOntoPad !== 'undefined') window.drawSigDataUrlOntoPad = drawSigDataUrlOntoPad;
  if (typeof clearSignature !== 'undefined') window.clearSignature = clearSignature;
  if (typeof toggleClientSignOffLock !== 'undefined') window.toggleClientSignOffLock = toggleClientSignOffLock;
  if (typeof confirmAndSaveWorkOrder !== 'undefined') window.confirmAndSaveWorkOrder = confirmAndSaveWorkOrder;
  if (typeof saveCurrentWorkOrder !== 'undefined') window.saveCurrentWorkOrder = saveCurrentWorkOrder;
  if (typeof exportToPDF !== 'undefined') window.exportToPDF = exportToPDF;
  if (typeof loadWorkOrderFromDB !== 'undefined') window.loadWorkOrderFromDB = loadWorkOrderFromDB;
  if (typeof deleteWorkOrder !== 'undefined') window.deleteWorkOrder = deleteWorkOrder;
  if (typeof clearAllWorkOrders !== 'undefined') window.clearAllWorkOrders = clearAllWorkOrders;
  if (typeof renderVaultTable !== 'undefined') window.renderVaultTable = renderVaultTable;
  if (typeof exportDBToJSON !== 'undefined') window.exportDBToJSON = exportDBToJSON;
  if (typeof importDBFromJSON !== 'undefined') window.importDBFromJSON = importDBFromJSON;
  if (typeof renderAnalyticsScreen !== 'undefined') window.renderAnalyticsScreen = renderAnalyticsScreen;
  if (typeof exportSummaryCSV !== 'undefined') window.exportSummaryCSV = exportSummaryCSV;
  if (typeof applySubnetPreset !== 'undefined') window.applySubnetPreset = applySubnetPreset;
  if (typeof runSubnetCalc !== 'undefined') window.runSubnetCalc = runSubnetCalc;
  if (typeof stepFiberNumber !== 'undefined') window.stepFiberNumber = stepFiberNumber;
  if (typeof runFiberColorLookup !== 'undefined') window.runFiberColorLookup = runFiberColorLookup;
  if (typeof calcLossBudget !== 'undefined') window.calcLossBudget = calcLossBudget;
})();
