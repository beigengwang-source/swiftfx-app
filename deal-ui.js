// 极速汇率 (SwiftFX) — Tab 2: KOL/KOC Deal-Desk UI & Cloud OTA Price Sync Controller

(function () {
  const CLOUD_APP_URL = "https://beigengwang-source.github.io/swiftfx-app/";
  const CLOUD_SYNC_BASES = [
    "https://raw.githubusercontent.com/beigengwang-source/swiftfx-app/main/sync",
    "./sync",
    "https://cdn.jsdelivr.net/gh/beigengwang-source/swiftfx-app@main/sync"
  ];

  const DEAL_STORAGE_KEYS = {
    DEAL_FORM: "swiftfx_deal_form_v1",
    TEAM_KEY: "swiftfx_team_key_v1",
    SYNC_HASH: "swiftfx_catalog_hash_v1",
    ACTIVE_VIEW: "swiftfx_active_view_v1"
  };

  const { CURRENCY_CATALOG, CURRENCY_MAP } = window.FXCatalog;
  const {
    evaluateExpression,
    convertCurrency,
    formatCurrencyAmount,
    formatRateNumber,
    formatChineseMagnitude
  } = window.FXEngine;

  const {
    COUNTRY_CHANNEL_PRESETS,
    calculateKolDeal,
    inferProductCategory,
    parseCsvRows,
    parseXlsxBuffer,
    buildCatalogFromRows,
    rebuildCatalogPayload,
    encryptCatalogWithPasscode,
    decryptCatalogWithPasscode,
    saveCatalogToDevice,
    loadCatalogFromDevice
  } = window.FXDealEngine;

  const dealState = {
    activeView: "fx", // "fx" | "deal"
    catalog: null,
    teamKey: "",
    syncHash: "",
    isCloudSyncing: false,
    isPublishing: false,
    channelPresetId: "vn_tk",
    targetCurrency: "VND",
    selectedTitle: "示例标准保护壳系列 (未解锁内部库)",
    selectedSub: "输入团队口令或点飞书专属链接可解锁全量 SPU 结算价库",
    selectedCode: "DEMO-01",
    costCny: "85",
    priceLocalExpr: "890000",
    priceCnyExpr: "",
    lastEditedPriceSide: "local", // "local" | "cny"
    platformFeePct: "22",
    returnCancelPct: "15",
    flatFeeExpr: "300",
    flatFeeCurrency: "USD",
    kolCommissionPct: "10",
    sampleQty: "1",
    estGrossOrders: "80",
    // SPU Picker state
    pickerCat: "pm",
    pickerQuery: "",
    expandedSpuIdx: null,
    // Update Modal tab
    updateTab: "cloud"
  };

  const dEls = {};

  function cacheDealDom() {
    dEls.tabFxBtn = document.getElementById("tabFxBtn");
    dEls.tabDealBtn = document.getElementById("tabDealBtn");
    dEls.fxSubToolbar = document.getElementById("fxSubToolbar");
    dEls.fxWorkspace = document.getElementById("fxWorkspace");
    dEls.dealWorkspace = document.getElementById("dealWorkspace");

    dEls.unlockBanner = document.getElementById("unlockBanner");
    dEls.teamKeyQuickInput = document.getElementById("teamKeyQuickInput");
    dEls.teamKeyUnlockBtn = document.getElementById("teamKeyUnlockBtn");
    dEls.catalogStatusText = document.getElementById("catalogStatusText");
    dEls.openUpdateCenterBtn = document.getElementById("openUpdateCenterBtn");

    dEls.selectedSpuBox = document.getElementById("selectedSpuBox");
    dEls.spuTitleText = document.getElementById("spuTitleText");
    dEls.spuSubText = document.getElementById("spuSubText");
    dEls.costCnyInput = document.getElementById("costCnyInput");
    dEls.costLocalHint = document.getElementById("costLocalHint");

    dEls.channelPresetBar = document.getElementById("channelPresetBar");
    dEls.dealCurrencySelect = document.getElementById("dealCurrencySelect");
    dEls.priceLocalInput = document.getElementById("priceLocalInput");
    dEls.priceLocalMag = document.getElementById("priceLocalMag");
    dEls.priceCnyInput = document.getElementById("priceCnyInput");
    dEls.multipleHint = document.getElementById("multipleHint");

    dEls.flatFeeInput = document.getElementById("flatFeeInput");
    dEls.flatFeeCurrSelect = document.getElementById("flatFeeCurrSelect");
    dEls.flatFeeConvertHint = document.getElementById("flatFeeConvertHint");
    dEls.kolCommInput = document.getElementById("kolCommInput");
    dEls.sampleQtyInput = document.getElementById("sampleQtyInput");
    dEls.estOrdersInput = document.getElementById("estOrdersInput");
    dEls.platFeeInput = document.getElementById("platFeeInput");
    dEls.returnRateInput = document.getElementById("returnRateInput");

    dEls.verdictBanner = document.getElementById("verdictBanner");
    dEls.verdictTitle = document.getElementById("verdictTitle");
    dEls.verdictAdvice = document.getElementById("verdictAdvice");
    dEls.kpiGrid = document.getElementById("kpiGrid");
    dEls.dealBreakdown = document.getElementById("dealBreakdown");
    dEls.copyDealCardBtn = document.getElementById("copyDealCardBtn");

    // SPU Picker Modal
    dEls.spuModal = document.getElementById("spuModal");
    dEls.closeSpuModal = document.getElementById("closeSpuModal");
    dEls.spuSearchInput = document.getElementById("spuSearchInput");
    dEls.spuCatBar = document.getElementById("spuCatBar");
    dEls.spuListContainer = document.getElementById("spuListContainer");

    // Hot-Update Center Modal
    dEls.updateModal = document.getElementById("updateModal");
    dEls.closeUpdateModal = document.getElementById("closeUpdateModal");
    dEls.updateTabBtns = document.querySelectorAll("[data-utab]");
    dEls.updateBody = document.getElementById("updateBody");
  }

  function isMacNativeAdmin() {
    return Boolean(
      window.webkit &&
      window.webkit.messageHandlers &&
      window.webkit.messageHandlers.nativeCloudPublish
    );
  }

  function extractKeyFromInputOrHash(str) {
    if (!str) return "";
    const trimmed = String(str).trim();
    const match = trimmed.match(/teamkey=([^&#\s]+)/i);
    if (match && match[1]) {
      try {
        return decodeURIComponent(match[1]);
      } catch (_) {
        return match[1];
      }
    }
    return trimmed;
  }

  function loadDealPersisted() {
    try {
      // 1. Check URL hash magic link (#teamkey=...)
      if (window.location.hash && /teamkey=/i.test(window.location.hash)) {
        const keyFromUrl = extractKeyFromInputOrHash(window.location.hash);
        if (keyFromUrl) {
          localStorage.setItem(DEAL_STORAGE_KEYS.TEAM_KEY, keyFromUrl);
          dealState.activeView = "deal";
          localStorage.setItem(DEAL_STORAGE_KEYS.ACTIVE_VIEW, "deal");
          if (window.history && window.history.replaceState) {
            window.history.replaceState(null, "", window.location.pathname + window.location.search);
          }
        }
      }

      const savedKey = localStorage.getItem(DEAL_STORAGE_KEYS.TEAM_KEY) || "";
      const adminPreKey = window.__SWIFTFX_ADMIN_DEFAULT_KEY__ || "";
      dealState.teamKey = savedKey || adminPreKey;
      dealState.syncHash = localStorage.getItem(DEAL_STORAGE_KEYS.SYNC_HASH) || "";

      const savedView = localStorage.getItem(DEAL_STORAGE_KEYS.ACTIVE_VIEW);
      if (savedView === "fx" || savedView === "deal") {
        dealState.activeView = savedView;
      }

      const savedForm = JSON.parse(localStorage.getItem(DEAL_STORAGE_KEYS.DEAL_FORM) || "null");
      if (savedForm && typeof savedForm === "object") {
        Object.assign(dealState, savedForm);
      }
    } catch (_) {}
  }

  function saveDealForm() {
    try {
      localStorage.setItem(
        DEAL_STORAGE_KEYS.DEAL_FORM,
        JSON.stringify({
          channelPresetId: dealState.channelPresetId,
          targetCurrency: dealState.targetCurrency,
          selectedTitle: dealState.selectedTitle,
          selectedSub: dealState.selectedSub,
          selectedCode: dealState.selectedCode,
          costCny: dealState.costCny,
          priceLocalExpr: dealState.priceLocalExpr,
          platformFeePct: dealState.platformFeePct,
          returnCancelPct: dealState.returnCancelPct,
          flatFeeExpr: dealState.flatFeeExpr,
          flatFeeCurrency: dealState.flatFeeCurrency,
          kolCommissionPct: dealState.kolCommissionPct,
          sampleQty: dealState.sampleQty,
          estGrossOrders: dealState.estGrossOrders
        })
      );
    } catch (_) {}
  }

  // Load local catalog (compare timestamps between Mac preload & IndexedDB so newer build always wins)
  async function initCatalogStore() {
    const preloaded =
      window.__SWIFTFX_PRELOADED_CATALOG__ &&
      window.__SWIFTFX_PRELOADED_CATALOG__.schema === "swiftfx-product-pack-v1"
        ? window.__SWIFTFX_PRELOADED_CATALOG__
        : null;

    if (preloaded) {
      dealState.catalog = preloaded;
    }

    const stored = await loadCatalogFromDevice();
    if (stored && stored.schema === "swiftfx-product-pack-v1") {
      if (!preloaded || String(stored.exportedAt || "") > String(preloaded.exportedAt || "")) {
        dealState.catalog = stored;
      } else {
        saveCatalogToDevice(preloaded).catch(() => {});
      }
    } else if (preloaded) {
      saveCatalogToDevice(preloaded).catch(() => {});
    }
    if (dealState.selectedCode === "DEMO-01" && dealState.catalog && Array.isArray(dealState.catalog.pmSeries) && dealState.catalog.pmSeries.length > 0) {
      const firstPm = dealState.catalog.pmSeries[2] || dealState.catalog.pmSeries[0];
      dealState.selectedTitle = firstPm.name;
      dealState.selectedSub = `PM确认基准价 · ${firstPm.spec || firstPm.cat}`;
      dealState.selectedCode = firstPm.id;
      dealState.costCny = String(firstPm.price);
    }
    renderCatalogHeaderStatus();
    renderDealAll();

    // If teamKey is bound, automatically check cloud OTA for newer version!
    if (dealState.teamKey) {
      checkCloudCatalogSync(false);
    }
  }

  // Automatic OTA Cloud Encrypted Price Sync
  async function checkCloudCatalogSync(manual) {
    if (dealState.isCloudSyncing) return;
    if (!dealState.teamKey) {
      if (manual) window.SwiftFXApp.showToast("请先输入团队授权口令或点飞书专属激活链接");
      return;
    }

    dealState.isCloudSyncing = true;
    renderCatalogHeaderStatus();

    const fetchFn = window.SwiftFXApp.fetchJson;
    let bestMeta = null;
    let bestBase = null;

    const bust = Date.now();
    for (const base of CLOUD_SYNC_BASES) {
      try {
        const meta = await fetchFn(`${base}/catalog-meta.json?t=${bust}`, 5000);
        if (meta && meta.schema === "swiftfx-cloud-meta-v1" && meta.hash) {
          if (!bestMeta || String(meta.updatedAt) > String(bestMeta.updatedAt)) {
            bestMeta = meta;
            bestBase = base;
          }
          // Raw GitHub is authoritative & instant; break early if found
          if (base.includes("raw.githubusercontent.com")) break;
        }
      } catch (_) {}
    }

    if (!bestMeta) {
      dealState.isCloudSyncing = false;
      renderCatalogHeaderStatus();
      if (manual) {
        window.SwiftFXApp.showToast("暂未连上云端同步源，已使用本地离线结算价库");
      }
      return;
    }

    // Already up to date?
    if (dealState.catalog && dealState.syncHash === bestMeta.hash && !manual) {
      dealState.isCloudSyncing = false;
      renderCatalogHeaderStatus();
      return;
    }

    try {
      const encObj = await fetchFn(`${bestBase}/catalog.enc.json?t=${bust}`, 9000);
      const encStr = typeof encObj === "string" ? encObj : JSON.stringify(encObj);
      const decrypted = await decryptCatalogWithPasscode(encStr, dealState.teamKey);
      dealState.catalog = decrypted;
      dealState.syncHash = bestMeta.hash;
      if (dealState.selectedCode === "DEMO-01" && Array.isArray(decrypted.pmSeries) && decrypted.pmSeries.length > 0) {
        const firstPm = decrypted.pmSeries[2] || decrypted.pmSeries[0];
        dealState.selectedTitle = firstPm.name;
        dealState.selectedSub = `系列基准价 · ${firstPm.spec || firstPm.cat}`;
        dealState.selectedCode = firstPm.id;
        dealState.costCny = String(firstPm.price);
      }
      localStorage.setItem(DEAL_STORAGE_KEYS.TEAM_KEY, dealState.teamKey);
      localStorage.setItem(DEAL_STORAGE_KEYS.SYNC_HASH, bestMeta.hash);
      await saveCatalogToDevice(decrypted).catch(() => {});

      window.SwiftFXApp.showToast(`✨ 已同步最新产品结算价库（${decrypted.version}）`);
    } catch (err) {
      if (manual) {
        window.SwiftFXApp.showToast(err && err.message ? err.message : "解密失败，请核对团队口令");
      }
    } finally {
      dealState.isCloudSyncing = false;
      renderCatalogHeaderStatus();
      renderDealAll();
      if (!dEls.updateModal.classList.contains("hidden")) {
        renderUpdateModalBody();
      }
    }
  }

  // Native macOS 1-Click Cloud Encrypted Publisher Bridge
  window.__onNativeCloudPublishResult = function (ok, message) {
    dealState.isPublishing = false;
    if (ok) {
      window.SwiftFXApp.showToast("✅ 云端加密价格库已发布！全团队打开手机 App 即自动更新");
    } else {
      window.SwiftFXApp.showToast(`发布异常：${message || "请检查网络与 GitHub 授权"}`);
    }
    if (!dEls.updateModal.classList.contains("hidden")) {
      renderUpdateModalBody();
    }
  };

  async function publishCatalogToCloudFromMac() {
    if (!isMacNativeAdmin()) {
      window.SwiftFXApp.showToast("云端一键发布仅在管理员 Mac 桌面客户端可用");
      return;
    }
    if (!dealState.catalog) {
      window.SwiftFXApp.showToast("当前无产品结算价库可发布");
      return;
    }
    const keyInput = document.getElementById("adminTeamKeyInput");
    const keyToUse = (keyInput && keyInput.value.trim()) || dealState.teamKey;
    if (!keyToUse || keyToUse.length < 4) {
      window.SwiftFXApp.showToast("请设置至少 4 位团队授权口令");
      return;
    }

    const verInput = document.getElementById("adminVersionInput");
    if (verInput && verInput.value.trim()) {
      dealState.catalog.version = verInput.value.trim();
    }

    dealState.teamKey = keyToUse;
    localStorage.setItem(DEAL_STORAGE_KEYS.TEAM_KEY, keyToUse);
    dealState.isPublishing = true;
    renderUpdateModalBody();

    try {
      const { encryptedStr, metaObj, hash } = await encryptCatalogWithPasscode(dealState.catalog, keyToUse);
      dealState.syncHash = hash;
      localStorage.setItem(DEAL_STORAGE_KEYS.SYNC_HASH, hash);
      await saveCatalogToDevice(dealState.catalog).catch(() => {});

      window.webkit.messageHandlers.nativeCloudPublish.postMessage({
        encryptedStr,
        metaStr: JSON.stringify(metaObj, null, 2),
        version: metaObj.version
      });
    } catch (err) {
      dealState.isPublishing = false;
      renderUpdateModalBody();
      window.SwiftFXApp.showToast(`加密失败：${err.message}`);
    }
  }

  // Switch Primary View (FX <-> KOL Deal Desk)
  function switchPrimaryView(view) {
    dealState.activeView = view;
    localStorage.setItem(DEAL_STORAGE_KEYS.ACTIVE_VIEW, view);
    dEls.tabFxBtn.classList.toggle("active", view === "fx");
    dEls.tabDealBtn.classList.toggle("active", view === "deal");
    dEls.fxSubToolbar.classList.toggle("view-hidden", view !== "fx");
    dEls.fxWorkspace.classList.toggle("view-hidden", view !== "fx");
    dEls.dealWorkspace.classList.toggle("view-hidden", view !== "deal");

    if (view === "deal") {
      renderDealAll();
    }
  }

  // Rendering Deal Desk
  function renderCatalogHeaderStatus() {
    if (!dEls.unlockBanner || !dEls.catalogStatusText) return;
    const hasCat = Boolean(dealState.catalog && dealState.catalog.stats);
    dEls.unlockBanner.classList.toggle("view-hidden", hasCat);

    if (dealState.isCloudSyncing) {
      dEls.catalogStatusText.textContent = "🔄 正在云端检查最新结算价与新品…";
    } else if (hasCat) {
      const st = dealState.catalog.stats;
      dEls.catalogStatusText.textContent = `已载入 ${dealState.catalog.version}（${st.spuCount} 系列 / ${st.pricedSkuCount} 款有价SKU）`;
    } else {
      dEls.catalogStatusText.textContent = "未解锁内部价格包 · 可输团队口令同步或直接手填结算价";
    }

    if (dEls.openUpdateCenterBtn) {
      if (isMacNativeAdmin()) {
        dEls.openUpdateCenterBtn.className = "sync-badge-btn cloud-admin";
        dEls.openUpdateCenterBtn.innerHTML = "☁️ 价格库更新与云端发布";
      } else {
        dEls.openUpdateCenterBtn.className = "sync-badge-btn";
        dEls.openUpdateCenterBtn.innerHTML = hasCat ? "🔄 价格库同步/新增" : "🔐 解锁/导入价格包";
      }
    }
  }

  function renderChannelSelectors() {
    dEls.channelPresetBar.innerHTML = COUNTRY_CHANNEL_PRESETS.map((p) => {
      const act = p.id === dealState.channelPresetId;
      return `<button class="ch-chip ${act ? "active" : ""}" data-ch-preset="${p.id}">${p.label}</button>`;
    }).join("");

    dEls.dealCurrencySelect.innerHTML = CURRENCY_CATALOG.filter((c) => c.code !== "CNY")
      .map(
        (c) =>
          `<option value="${c.code}" ${c.code === dealState.targetCurrency ? "selected" : ""}>${c.flag} ${c.code} · ${c.name}</option>`
      )
      .join("");

    const feeCurrs = [dealState.targetCurrency, "USD", "CNY"].filter((v, i, a) => a.indexOf(v) === i);
    if (!feeCurrs.includes(dealState.flatFeeCurrency)) {
      dealState.flatFeeCurrency = dealState.targetCurrency;
    }
    dEls.flatFeeCurrSelect.innerHTML = feeCurrs
      .map((code) => {
        const m = CURRENCY_MAP[code];
        return `<option value="${code}" ${code === dealState.flatFeeCurrency ? "selected" : ""}>${code} (${m ? m.name : code})</option>`;
      })
      .join("");
  }

  function syncFormInputsFromState() {
    dEls.spuTitleText.textContent = dealState.selectedTitle || "手动输入产品结算价";
    dEls.spuSubText.textContent = dealState.selectedSub || "点击可从内部 SPU 库中检索带入";

    if (document.activeElement !== dEls.costCnyInput) {
      dEls.costCnyInput.value = dealState.costCny;
    }
    if (document.activeElement !== dEls.priceLocalInput) {
      dEls.priceLocalInput.value = dealState.priceLocalExpr;
    }
    if (document.activeElement !== dEls.flatFeeInput) {
      dEls.flatFeeInput.value = dealState.flatFeeExpr;
    }
    if (document.activeElement !== dEls.kolCommInput) {
      dEls.kolCommInput.value = dealState.kolCommissionPct;
    }
    if (document.activeElement !== dEls.sampleQtyInput) {
      dEls.sampleQtyInput.value = dealState.sampleQty;
    }
    if (document.activeElement !== dEls.estOrdersInput) {
      dEls.estOrdersInput.value = dealState.estGrossOrders;
    }
    if (document.activeElement !== dEls.platFeeInput) {
      dEls.platFeeInput.value = dealState.platformFeePct;
    }
    if (document.activeElement !== dEls.returnRateInput) {
      dEls.returnRateInput.value = dealState.returnCancelPct;
    }
  }

  function evaluateDealAndRender() {
    const rates = window.SwiftFXApp.getEffectiveRates();
    const targetCode = dealState.targetCurrency;
    const targetMeta = CURRENCY_MAP[targetCode] || CURRENCY_MAP.VND;
    const cnyMeta = CURRENCY_MAP.CNY;

    const costEval = evaluateExpression(dealState.costCny);
    const costCnyVal = costEval.ok ? costEval.value : 0;

    const cnyToLocal = convertCurrency(1, "CNY", targetCode, rates);

    // Bidirectional Selling Price sync
    let priceLocalVal = 0;
    if (dealState.lastEditedPriceSide === "cny" && dealState.priceCnyExpr !== "") {
      const cnyEval = evaluateExpression(dealState.priceCnyExpr);
      const pCny = cnyEval.ok ? cnyEval.value : 0;
      priceLocalVal = pCny * cnyToLocal;
      const dec = targetMeta.decimals === 0 ? 0 : 2;
      dealState.priceLocalExpr = priceLocalVal > 0 ? String(Number(priceLocalVal.toFixed(dec))) : "0";
      if (document.activeElement !== dEls.priceLocalInput) {
        dEls.priceLocalInput.value = dealState.priceLocalExpr;
      }
    } else {
      const locEval = evaluateExpression(dealState.priceLocalExpr);
      priceLocalVal = locEval.ok ? locEval.value : 0;
      const eqCny = cnyToLocal > 0 ? priceLocalVal / cnyToLocal : 0;
      if (document.activeElement !== dEls.priceCnyInput) {
        dEls.priceCnyInput.value = eqCny > 0 ? eqCny.toFixed(2) : "";
      }
    }

    const flatEval = evaluateExpression(dealState.flatFeeExpr);
    const flatFeeVal = flatEval.ok ? flatEval.value : 0;

    // Update field helper hints (Local settlement cost + Anti-zero-counting magnitude!)
    if (costCnyVal > 0) {
      const costLoc = costCnyVal * cnyToLocal;
      const mag = formatChineseMagnitude(costLoc, targetMeta.unitHint);
      dEls.costLocalHint.textContent = `≈ ${targetMeta.symbol}${formatCurrencyAmount(costLoc, targetMeta)} ${targetCode}${mag ? ` (${mag})` : ""}`;
    } else {
      dEls.costLocalHint.textContent = "⚠️ 请输入 >0 的人民币结算价";
    }

    const priceMag = formatChineseMagnitude(priceLocalVal, targetMeta.unitHint);
    dEls.priceLocalMag.textContent = priceMag
      ? `${priceMag} · 1 CNY = ${formatRateNumber(cnyToLocal)} ${targetCode}`
      : `实时汇率 1 CNY = ${formatRateNumber(cnyToLocal)} ${targetCode}`;

    const result = calculateKolDeal(
      {
        costCny: costCnyVal,
        targetCurrency: targetCode,
        priceLocal: priceLocalVal,
        platformFeePct: evaluateExpression(dealState.platformFeePct).value,
        returnCancelPct: evaluateExpression(dealState.returnCancelPct).value,
        flatFeeAmount: flatFeeVal,
        flatFeeCurrency: dealState.flatFeeCurrency,
        kolCommissionPct: evaluateExpression(dealState.kolCommissionPct).value,
        sampleQty: evaluateExpression(dealState.sampleQty).value,
        estGrossOrders: evaluateExpression(dealState.estGrossOrders).value
      },
      window.FXEngine,
      rates
    );

    if (!result.ok) {
      dEls.multipleHint.textContent = "待填有效结算价";
      dEls.flatFeeConvertHint.textContent = "";
      dEls.verdictBanner.className = "verdict-banner loss_unit";
      dEls.verdictTitle.textContent = "⚠️ 缺少有效结算成本 · 暂停毛利推演";
      dEls.verdictAdvice.textContent = result.message;
      dEls.kpiGrid.innerHTML = "";
      dEls.dealBreakdown.innerHTML = "";
      return;
    }

    dEls.multipleHint.textContent =
      result.pricingMultiple > 0
        ? `定价倍率：${result.pricingMultiple.toFixed(2)}x 结算价`
        : "请输入售价";

    const flatLocMag = formatChineseMagnitude(result.flatFeeLocal, targetMeta.unitHint);
    dEls.flatFeeConvertHint.textContent =
      flatFeeVal > 0
        ? `折合 ¥${formatCurrencyAmount(result.flatFeeCny, cnyMeta)} / $${result.flatFeeUsd.toFixed(1)} / ${formatCurrencyAmount(result.flatFeeLocal, targetMeta)} ${targetCode}${flatLocMag ? ` [${flatLocMag}]` : ""}`
        : "0 坑位费（纯佣金带货模式）";

    // Verdict Banner
    dEls.verdictBanner.className = `verdict-banner ${result.verdict}`;
    dEls.verdictTitle.textContent = result.verdictTitle;
    dEls.verdictAdvice.textContent = result.verdictAdvice;

    // 4 Decision KPIs
    const profitSign = result.estNetProfitCny >= 0 ? "+" : "";
    const profitCls = result.estNetProfitCny > 0 ? "pos" : result.estNetProfitCny < 0 ? "neg" : "";
    const profitLocStr = formatCurrencyAmount(result.estNetProfitLocal, targetMeta);
    const profitLocMag = formatChineseMagnitude(result.estNetProfitLocal, targetMeta.unitHint);

    const beText = result.isUnitNegative
      ? "无法保本"
      : result.breakEvenGrossUnits === 0
      ? "第 1 单即赚"
      : `${result.breakEvenGrossUnits} 件`;

    const beSub = result.isUnitNegative
      ? "单件边际亏损，需提价或降佣"
      : `扣退净成交 ≥ ${result.breakEvenNetUnits} 件 · 保本净销 ¥${formatCurrencyAmount(result.breakEvenNetGmvCny, cnyMeta)}`;

    const roasText = result.estBookRoas !== null ? `${result.estBookRoas.toFixed(2)}x` : "纯自然/0费";
    const beRoasSub =
      result.breakEvenBookRoas !== null && result.breakEvenBookRoas > 0
        ? `保本净销 ROAS 须 ≥ ${result.breakEvenBookRoas.toFixed(2)}x（非利润率）`
        : "无固定坑位费门槛";

    const unitCls = result.unitMarginCny > 0 ? "pos" : "neg";
    const maxFeeMag = formatChineseMagnitude(result.maxFlatFeeLocal, targetMeta.unitHint);

    dEls.kpiGrid.innerHTML = `
      <div class="kpi-box">
        <div class="kpi-label">本单预计净赚/净亏（扣全成本）</div>
        <div class="kpi-main ${profitCls}">${profitSign}¥${formatCurrencyAmount(result.estNetProfitCny, cnyMeta)}</div>
        <div class="kpi-sub">${targetMeta.symbol}${profitLocStr}${profitLocMag ? ` (${profitLocMag})` : ""}<br>净利率 ${result.estNetProfitMarginPct.toFixed(1)}%</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">保本底线销量（含${result.returnCancelPct}%退取缓冲）</div>
        <div class="kpi-main">${beText}</div>
        <div class="kpi-sub">${beSub}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">预估账面净销 ROAS（净成交÷达人总费）</div>
        <div class="kpi-main">${roasText}</div>
        <div class="kpi-sub">${beRoasSub}<br>达人净利回报率: ${result.estProfitRoiPct !== null ? result.estProfitRoiPct.toFixed(1) + "%" : "不适用"}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">单件边际毛利（未摊坑位费前）</div>
        <div class="kpi-main ${unitCls}">¥${result.unitMarginCny.toFixed(2)}</div>
        <div class="kpi-sub">${targetMeta.symbol}${formatCurrencyAmount(result.unitMarginLocal, targetMeta)} (${result.unitMarginPct.toFixed(1)}%)<br>该量保本坑位上限: $${result.maxFlatFeeUsd.toFixed(0)} / ¥${result.maxFlatFeeCny.toFixed(0)}${maxFeeMag ? ` (${maxFeeMag})` : ""}</div>
      </div>
    `;

    const netGmvLocMag = formatChineseMagnitude(result.estNetGmvLocal, targetMeta.unitHint);
    dEls.dealBreakdown.innerHTML = `
      <div class="bd-line"><span>预估下单 ${result.estGrossOrders} 件 → 扣 ${result.returnCancelPct}% 退取后净成交</span><strong>${result.estNetUnits.toFixed(1)} 件</strong></div>
      <div class="bd-line"><span>预估扣退净成交额（Net GMV）</span><strong>¥${formatCurrencyAmount(result.estNetGmvCny, cnyMeta)}（${targetMeta.symbol}${formatCurrencyAmount(result.estNetGmvLocal, targetMeta)}${netGmvLocMag ? ` · ${netGmvLocMag}` : ""}）</strong></div>
      <div class="bd-line"><span>达人总投入（坑位 ¥${result.flatFeeCny.toFixed(0)} + 寄样${result.sampleQty}件 ¥${result.sampleCostCny.toFixed(0)} + 佣金 ¥${(result.estNetUnits * result.kolCommUnitCny).toFixed(0)}）</span><strong>¥${formatCurrencyAmount(result.totalKolSpendCny, cnyMeta)}</strong></div>
      <div class="bd-line"><span>产品总结算成本（${result.estNetUnits.toFixed(1)} 净成交件 × ¥${result.costCny.toFixed(2)}）</span><strong>¥${formatCurrencyAmount(result.estNetUnits * result.costCny, cnyMeta)}</strong></div>
    `;

    dealState._lastResult = result;
  }

  function renderDealAll() {
    renderCatalogHeaderStatus();
    renderChannelSelectors();
    syncFormInputsFromState();
    evaluateDealAndRender();
  }

  // Copy Executive KOL Negotiation Card for Feishu
  function copyDealSummaryCard() {
    const r = dealState._lastResult;
    if (!r || !r.ok) {
      window.SwiftFXApp.showToast("请先完善有效结算价与售价再复制");
      return;
    }
    const tm = CURRENCY_MAP[r.targetCurrency] || CURRENCY_MAP.VND;
    const cm = CURRENCY_MAP.CNY;
    const sign = r.estNetProfitCny >= 0 ? "+" : "";
    const text = [
      `【KOL/KOC 谈单毛利与 ROI 测算卡】`,
      `• 产品：${dealState.selectedTitle}（结算价 ¥${r.costCny.toFixed(2)} ≈ ${tm.symbol}${formatCurrencyAmount(r.costLocal, tm)}）`,
      `• 站点/汇率：1 CNY = ${formatRateNumber(r.cnyToLocal)} ${r.targetCurrency}（平台扣点 ${r.platformFeePct}% · 退取率 ${r.returnCancelPct}%）`,
      `• 粉丝成交价：${tm.symbol}${formatCurrencyAmount(r.priceLocal, tm)} ${r.targetCurrency}（折 ¥${r.priceCny.toFixed(2)} · 倍率 ${r.pricingMultiple.toFixed(2)}x）`,
      `• 达人条件：坑位费 ${r.flatFeeAmount} ${r.flatFeeCurrency}（折 ¥${r.flatFeeCny.toFixed(0)}）+ 佣金 ${r.kolCommissionPct}% + 寄样 ${r.sampleQty} 件`,
      `------------------------`,
      `• 单件边际毛利：¥${r.unitMarginCny.toFixed(2)}（${r.unitMarginPct.toFixed(1)}%）`,
      `• 保本底线：须下单 ≥ ${r.breakEvenGrossUnits} 件（净成交 ${r.breakEvenNetUnits} 件 · 保本净销 ROAS ${r.breakEvenBookRoas !== null ? r.breakEvenBookRoas.toFixed(2) + "x" : "首单即赚"}）`,
      `• 预估 ${r.estGrossOrders} 单结果：净成交额 ¥${formatCurrencyAmount(r.estNetGmvCny, cm)} ｜ 账面净销 ROAS ${r.estBookRoas !== null ? r.estBookRoas.toFixed(2) + "x" : "--"}`,
      `• 预计扣全成本净利：${sign}¥${formatCurrencyAmount(r.estNetProfitCny, cm)}（净利率 ${r.estNetProfitMarginPct.toFixed(1)}% · 该量保本最高坑位上限 $${r.maxFlatFeeUsd.toFixed(0)} / ¥${r.maxFlatFeeCny.toFixed(0)}）`,
      `• 判定：${r.verdictTitle}`
    ].join("\n");

    window.SwiftFXApp.copyText(text, "已复制谈单测算卡，可直接粘贴至飞书汇报或留底");
  }

  // =========================================================================
  // SPU / SKU Picker Modal (Instant 2ms Search across 489 SPUs & 14,459 SKUs)
  // =========================================================================

  function openSpuPicker() {
    if (!dealState.catalog) {
      openUpdateCenter("cloud");
      window.SwiftFXApp.showToast("请先输入一次团队授权口令解锁产品结算价库");
      return;
    }
    dealState.pickerQuery = "";
    dealState.expandedSpuIdx = null;
    dEls.spuSearchInput.value = "";
    renderSpuPicker();
    dEls.spuModal.classList.remove("hidden");
    dEls.spuListContainer.scrollTop = 0;

    // Only auto-focus search input on wide desktop with fine pointer;
    // on iPhone touch screens, avoid popping up the virtual keyboard and covering the SPU list!
    const isCoarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (!isCoarse && window.innerWidth >= 840) {
      setTimeout(() => dEls.spuSearchInput.focus(), 60);
    }
  }

  function renderSpuPicker() {
    const cat = dealState.catalog;
    if (!cat) return;

    const tabs = [
      { id: "pm", label: `⭐ 主力系列(${(cat.pmSeries || []).length})` },
      { id: "all", label: `🔥 全部SPU(${(cat.spuList || []).length})` },
      { id: "手机壳", label: "手机壳" },
      { id: "保护膜", label: "保护膜" },
      { id: "风扇与穿戴", label: "风扇与穿戴" },
      { id: "充电与车载", label: "充电与车载" }
    ];

    dEls.spuCatBar.innerHTML = tabs
      .map(
        (t) =>
          `<button class="ch-chip ${dealState.pickerCat === t.id ? "active" : ""}" data-spu-cat="${t.id}">${t.label}</button>`
      )
      .join("");

    const q = (dealState.pickerQuery || "").trim().toLowerCase();
    const rates = window.SwiftFXApp.getEffectiveRates();
    const tCode = dealState.targetCurrency;
    const tMeta = CURRENCY_MAP[tCode] || CURRENCY_MAP.VND;
    const cnyToLoc = convertCurrency(1, "CNY", tCode, rates);

    // Search Mode: search both PM series, SPU series, and 14,459 SKUs directly
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      const matchFn = (txt) => terms.every((t) => txt.includes(t));

      let html = "";
      let shown = 0;

      // 1. Matching PM series
      for (const pm of cat.pmSeries || []) {
        const hay = `${pm.name} ${pm.spec} ${pm.cat}`.toLowerCase();
        if (matchFn(hay)) {
          const loc = pm.price * cnyToLoc;
          html += `
            <div class="spu-item-card" data-pick-pm="${pm.id}">
              <div class="spu-item-head">
                <div>
                  <div style="font-weight:700;font-size:0.86rem">⭐ ${escapeHtml(pm.name)}</div>
                  <div style="font-size:0.72rem;color:var(--text-muted)">系列基准价 · ${escapeHtml(pm.spec || pm.cat || "")}</div>
                </div>
                <div style="text-align:right">
                  <div class="spu-price-tag">¥${pm.price.toFixed(2)}</div>
                  <div style="font-size:11px;color:var(--text-muted)">${tMeta.symbol}${formatCurrencyAmount(loc, tMeta)}</div>
                </div>
              </div>
            </div>
          `;
          shown++;
        }
      }

      // 2. Matching individual SKUs (capped at top 60 for ultra-fast DOM)
      const spuArr = cat.spuList || [];
      for (let i = 0; i < (cat.skus || []).length && shown < 65; i++) {
        const [sku, name, sIdx, price] = cat.skus[i];
        const serName = spuArr[sIdx] ? spuArr[sIdx].name : "";
        const hay = `${sku} ${name} ${serName}`.toLowerCase();
        if (!matchFn(hay)) continue;

        const priceHtml =
          price > 0
            ? `<div class="spu-price-tag">¥${Number(price).toFixed(2)}</div>
               <div style="font-size:0.69rem;color:var(--text-muted)">${tMeta.symbol}${formatCurrencyAmount(price * cnyToLoc, tMeta)}</div>`
            : `<div style="color:var(--amber);font-weight:700;font-size:0.75rem">待补结算价</div>`;

        html += `
          <div class="spu-item-card" data-pick-sku="${escapeHtml(sku)}" data-pick-name="${escapeHtml(name)}" data-pick-ser="${escapeHtml(serName)}" data-pick-price="${price > 0 ? price : ""}">
            <div class="spu-item-head">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:0.82rem;word-break:break-word;line-height:1.36">${escapeHtml(name)}</div>
                <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">SKU: ${escapeHtml(sku)}</div>
              </div>
              <div style="text-align:right;flex-shrink:0">${priceHtml}</div>
            </div>
          </div>
        `;
        shown++;
      }

      dEls.spuListContainer.innerHTML =
        html || `<div style="text-align:center;padding:30px;color:var(--text-muted)">未找到匹配的 SPU 或 SKU，可在更新中心新增新品</div>`;
      return;
    }

    // Browse Mode: Flagship Series
    if (dealState.pickerCat === "pm" && (cat.pmSeries || []).length > 0) {
      dEls.spuListContainer.innerHTML = cat.pmSeries
        .map((pm) => {
          const loc = pm.price * cnyToLoc;
          return `
            <div class="spu-item-card" data-pick-pm="${pm.id}">
              <div class="spu-item-head">
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:0.86rem;line-height:1.35">⭐ ${escapeHtml(pm.name)}</div>
                  <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">${escapeHtml(pm.spec || pm.cat || "")}</div>
                </div>
                <div style="text-align:right;flex-shrink:0">
                  <div class="spu-price-tag">¥${pm.price.toFixed(2)}</div>
                  <div style="font-size:0.68rem;color:var(--text-muted)">≈ ${tMeta.symbol}${formatCurrencyAmount(loc, tMeta)}</div>
                </div>
              </div>
            </div>
          `;
        })
        .join("");
      return;
    }

    // Browse SPU Series List (filtered by category)
    const filteredSpus = (cat.spuList || []).filter(
      (s) => dealState.pickerCat === "all" || dealState.pickerCat === "pm" || s.cat === dealState.pickerCat
    );

    const visibleSpus = filteredSpus.slice(0, 120);
    dEls.spuListContainer.innerHTML = visibleSpus
      .map((spu) => {
        const isExp = dealState.expandedSpuIdx === spu.idx;
        const rangeStr =
          spu.minP !== null
            ? spu.minP === spu.maxP
              ? `¥${spu.minP.toFixed(2)}`
              : `¥${spu.minP.toFixed(2)} ~ ¥${spu.maxP.toFixed(2)}`
            : "待补结算价";
        const repLoc = spu.repPrice ? spu.repPrice * cnyToLoc : 0;

        let subSkusHtml = "";
        if (isExp) {
          const childSkus = (cat.skus || []).filter((r) => r[2] === spu.idx).slice(0, 50);
          subSkusHtml = `
            <div class="sku-sublist">
              <button class="sku-row-btn" style="border-color:var(--accent);background:var(--accent-soft)" data-pick-sku="${escapeHtml(spu.repSku)}" data-pick-name="${escapeHtml(spu.name)} (系列主力代表价)" data-pick-ser="${escapeHtml(spu.cat)}" data-pick-price="${spu.medP || spu.repPrice || ""}" type="button">
                <span class="sku-row-title"><strong>⚡ 直接带入该系列主力代表价</strong></span>
                <strong style="color:var(--accent);flex-shrink:0">¥${(spu.medP || spu.repPrice || 0).toFixed(2)}</strong>
              </button>
              ${childSkus
                .map(([sku, name, _, p]) => {
                  return `
                    <button class="sku-row-btn" data-pick-sku="${escapeHtml(sku)}" data-pick-name="${escapeHtml(name)}" data-pick-ser="${escapeHtml(spu.name)}" data-pick-price="${p > 0 ? p : ""}" type="button">
                      <span class="sku-row-title">${escapeHtml(name)} <span style="color:var(--text-muted)">(${escapeHtml(sku)})</span></span>
                      <strong style="flex-shrink:0;color:${p > 0 ? "var(--accent)" : "var(--amber)"}">${p > 0 ? `¥${Number(p).toFixed(2)}` : "待补价"}</strong>
                    </button>
                  `;
                })
                .join("")}
            </div>
          `;
        }

        return `
          <div class="spu-item-card ${isExp ? "expanded" : ""}" data-spu-card="${spu.idx}">
            <div class="spu-item-head" data-toggle-spu="${spu.idx}">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:0.86rem;line-height:1.35;word-break:break-word">${escapeHtml(spu.name)}</div>
                <div style="font-size:0.71rem;color:var(--text-muted);margin-top:2px">${escapeHtml(spu.cat)} · ${spu.count} 款SKU · ${isExp ? "▲ 点击收起" : "▼ 点击展开选机型"}</div>
              </div>
              <div style="text-align:right;flex-shrink:0">
                <div class="spu-price-tag">${rangeStr}</div>
                ${repLoc > 0 ? `<div style="font-size:0.68rem;color:var(--text-muted)">≈ ${tMeta.symbol}${formatCurrencyAmount(repLoc, tMeta)}</div>` : ""}
              </div>
            </div>
            ${subSkusHtml}
          </div>
        `;
      })
      .join("");
  }

  function applyPickedProduct(title, sub, code, priceCny) {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    dealState.selectedTitle = title;
    dealState.selectedSub = sub;
    dealState.selectedCode = code;
    dealState.costCny = priceCny !== "" && priceCny !== null && Number(priceCny) > 0 ? String(Number(priceCny)) : "";
    saveDealForm();
    dEls.spuModal.classList.add("hidden");
    renderDealAll();
    requestAnimationFrame(() => {
      if (dEls.dealWorkspace) dEls.dealWorkspace.scrollTo({ top: 0, behavior: "smooth" });
    });
    if (!dealState.costCny) {
      window.SwiftFXApp.showToast("该编码暂无财务结算价，请手填预估人民币结算价");
    } else {
      window.SwiftFXApp.showToast(`已选：${title}（¥${dealState.costCny}）`);
    }
  }

  // =========================================================================
  // Zero-Code Price Policy & New Product Hot-Update Center Modal
  // =========================================================================

  function openUpdateCenter(tab) {
    dealState.updateTab = tab || "cloud";
    renderUpdateModalBody();
    dEls.updateModal.classList.remove("hidden");
  }

  function renderUpdateModalBody() {
    dEls.updateTabBtns.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-utab") === dealState.updateTab);
    });

    const cat = dealState.catalog;
    const statsLine = cat
      ? `当前版本：<strong>${escapeHtml(cat.version)}</strong>（${cat.stats.spuCount} 个 SPU 系列 / ${cat.stats.pricedSkuCount} 个有价 SKU）`
      : `当前状态：<strong>尚未加载内部价格包</strong>`;

    if (dealState.updateTab === "cloud") {
      const magicLink = dealState.teamKey ? `${CLOUD_APP_URL}#teamkey=${encodeURIComponent(dealState.teamKey)}` : "";
      const isAdmin = isMacNativeAdmin();

      dEls.updateBody.innerHTML = `
        <div class="info-callout">
          ${statsLine}<br>
          🔒 <strong>安全防泄密机制</strong>：云端仅托管 256 位 AES-GCM 强加密密文，外部人员打开网址无法看到任何底价；团队成员点一次飞书专属链接（或输一次口令）后，<strong>每次打开手机 App 自动联网静默同步你上传的最新价格与新品</strong>，无需重装 App。
        </div>

        <div class="form-group">
          <label class="form-label">团队授权口令（或直接粘贴飞书专属激活链接）</label>
          <input id="adminTeamKeyInput" class="form-input" type="text" value="${escapeHtml(dealState.teamKey)}" placeholder="输入团队授权口令或直接粘贴飞书激活链接" />
        </div>

        ${
          isAdmin
            ? `
          <div class="form-group">
            <label class="form-label">本次发布版本号备注（全团队手机端可见）</label>
            <input id="adminVersionInput" class="form-input" type="text" value="${escapeHtml(cat ? cat.version : "2026-12 结算价更新版")}" />
          </div>
          <button id="btnAdminCloudPush" class="deal-primary-btn" style="width:100%;margin-bottom:10px;background:linear-gradient(135deg,#2563eb,#0891b2)" ${dealState.isPublishing ? "disabled" : ""}>
            ${dealState.isPublishing ? "☁️ 正在本地加密并上传至云端…" : "☁️ 一键加密上传当前价格库（全团队手机打开自动更新）"}
          </button>
        `
            : ""
        }

        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button id="btnCloudPullNow" class="small-btn primary" style="flex:1;padding:11px">
            ${dealState.isCloudSyncing ? "正在同步…" : "🔄 立即联网拉取云端最新价格"}
          </button>
          ${
            magicLink
              ? `<button id="btnCopyFeishuLink" class="small-btn" style="flex:1;padding:11px">🔗 复制飞书团队一键激活链接</button>`
              : ""
          }
        </div>
      `;

      const pullBtn = document.getElementById("btnCloudPullNow");
      if (pullBtn) {
        pullBtn.addEventListener("click", () => {
          const val = extractKeyFromInputOrHash(document.getElementById("adminTeamKeyInput").value);
          if (!val) {
            window.SwiftFXApp.showToast("请输入团队授权口令");
            return;
          }
          dealState.teamKey = val;
          checkCloudCatalogSync(true);
        });
      }

      const copyLinkBtn = document.getElementById("btnCopyFeishuLink");
      if (copyLinkBtn) {
        copyLinkBtn.addEventListener("click", () => {
          const val = extractKeyFromInputOrHash(document.getElementById("adminTeamKeyInput").value) || dealState.teamKey;
          const link = `${CLOUD_APP_URL}#teamkey=${encodeURIComponent(val)}`;
          const msg = `【极速汇率 & 达人谈单ROI算账App】\n点击下方专属链接打开（iPhone Safari 点「分享 → 添加到主屏幕」即可独立全屏秒开），已自动绑定内部 SPU 结算价实时同步：\n${link}`;
          window.SwiftFXApp.copyText(msg, "已复制飞书群通知话术与一键激活链接！");
        });
      }

      const pushBtn = document.getElementById("btnAdminCloudPush");
      if (pushBtn) {
        pushBtn.addEventListener("click", publishCatalogToCloudFromMac);
      }
      return;
    }

    if (dealState.updateTab === "import") {
      dEls.updateBody.innerHTML = `
        <div class="info-callout">
          ${statsLine}<br>
          支持直接选入财务或 ERP 导出的 <strong>Excel (<code>.xlsx</code>)、<code>.csv</code> 表格</strong> 或数据包（自动识别 <code>SPU系列 / SKU / 品名 / 结算价</code> 表头，0 值自动拦截防错算）。在电脑端导入后，切到「云端同步」点一下上传，全团队手机即自动同步！
        </div>

        <div class="form-group">
          <label class="form-label">更新方式</label>
          <select id="importMergeMode" class="form-select">
            <option value="merge" selected>增量合并更新（推荐：上新品、局部调价格政策，保留原有其他产品）</option>
            <option value="replace">全量覆盖替换（适用：导入新月度完整版集团结算价总表）</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">新版本号标记</label>
          <input id="importVersionLabel" class="form-input" type="text" value="${new Date().toISOString().slice(0, 10)} 价格政策更新版" />
        </div>

        <div class="form-group">
          <label class="form-label">选择本地 Excel (.xlsx) / .csv / .json / .enc 文件</label>
          <input id="importFileInput" class="form-input" type="file" accept=".csv,.xlsx,.json,.enc,.txt" />
        </div>

        <div style="display:flex;gap:8px;margin-top:12px">
          <button id="btnDownloadCsvTpl" class="small-btn" style="flex:1;padding:10px">📥 下载新品导入 CSV 模板</button>
          ${cat ? `<button id="btnExportJsonBackup" class="small-btn" style="flex:1;padding:10px">💾 导出当前价格库备份</button>` : ""}
        </div>
      `;

      document.getElementById("importFileInput").addEventListener("change", handleFileImport);
      document.getElementById("btnDownloadCsvTpl").addEventListener("click", downloadCsvTemplate);
      const expBtn = document.getElementById("btnExportJsonBackup");
      if (expBtn) expBtn.addEventListener("click", exportLocalBackupJson);
      return;
    }

    if (dealState.updateTab === "manual") {
      dEls.updateBody.innerHTML = `
        <div class="info-callout">
          新品刚上市还没进财务大表？在这里 5 秒手填录入（或输入已有 SKU 编码直接改结算价）。保存后在电脑端点「云端上传」即可分发给全团队。
        </div>
        <div class="form-group">
          <label class="form-label">SPU 系列名称（必填，如：旗舰支架壳系列）</label>
          <input id="mSpuInput" class="form-input" type="text" placeholder="例如：旗舰磁吸支架壳" />
        </div>
        <div class="form-group">
          <label class="form-label">中文品名 / 规格说明（必填）</label>
          <input id="mNameInput" class="form-input" type="text" placeholder="例如：旗舰磁吸支架壳-6.9寸-黑色" />
        </div>
        <div class="deal-row-2">
          <div class="form-group">
            <label class="form-label">人民币结算价 ¥（必填）</label>
            <input id="mPriceInput" class="form-input" type="number" step="0.01" placeholder="如 117.00" />
          </div>
          <div class="form-group">
            <label class="form-label">SKU 编码（选填）</label>
            <input id="mSkuInput" class="form-input" type="text" placeholder="留空自动生成编码" />
          </div>
        </div>
        <button id="btnSaveManualProduct" class="deal-primary-btn" style="width:100%;margin-top:6px">＋ 保存新品 / 更新结算价并带入测算</button>
      `;

      document.getElementById("btnSaveManualProduct").addEventListener("click", saveManualNewProduct);
    }
  }

  async function handleFileImport(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const mergeMode = document.getElementById("importMergeMode").value;
    const verLabel = document.getElementById("importVersionLabel").value.trim();
    const fname = file.name.toLowerCase();

    try {
      let nextCatalog = null;

      if (fname.endsWith(".xlsx")) {
        const ab = await file.arrayBuffer();
        const rows = await parseXlsxBuffer(ab);
        nextCatalog = buildCatalogFromRows(rows, dealState.catalog, mergeMode, verLabel);
      } else {
        const text = await file.text();
        if (fname.endsWith(".enc") || text.includes("swiftfx-aes256gcm-v1")) {
          const pwd = dealState.teamKey || window.prompt("请输入该加密价格包的授权口令：") || "";
          nextCatalog = await decryptCatalogWithPasscode(text, pwd);
        } else if (fname.endsWith(".json") || text.trim().startsWith("{")) {
          const parsed = JSON.parse(text);
          if (parsed.schema === "swiftfx-product-pack-v1") {
            nextCatalog = parsed;
          } else {
            throw new Error("未识别的 JSON 价格包结构");
          }
        } else {
          const rows = parseCsvRows(text);
          nextCatalog = buildCatalogFromRows(rows, dealState.catalog, mergeMode, verLabel);
        }
      }

      dealState.catalog = nextCatalog;
      await saveCatalogToDevice(nextCatalog).catch(() => {});
      renderDealAll();
      renderUpdateModalBody();
      window.SwiftFXApp.showToast(
        `✅ 导入成功！当前共 ${nextCatalog.stats.spuCount} 个系列 / ${nextCatalog.stats.pricedSkuCount} 款有价 SKU`
      );
    } catch (err) {
      window.SwiftFXApp.showToast(`导入失败：${err.message}`);
    }
  }

  async function saveManualNewProduct() {
    const spu = document.getElementById("mSpuInput").value.trim();
    const name = document.getElementById("mNameInput").value.trim() || spu;
    const price = parseFloat(document.getElementById("mPriceInput").value);
    const sku = document.getElementById("mSkuInput").value.trim() || `NEW-${Date.now().toString().slice(-6)}`;

    if (!spu || !(price > 0)) {
      window.SwiftFXApp.showToast("请填写 SPU 系列名称与大于 0 的人民币结算价");
      return;
    }

    const rows = [
      ["SPU系列名称", "SKU编码", "中文品名", "人民币结算价(CNY)", "品类"],
      [spu, sku, name, String(price), inferProductCategory(name, spu)]
    ];
    const ver = `${new Date().toISOString().slice(0, 10)} 含新品更新版`;
    const nextCatalog = buildCatalogFromRows(rows, dealState.catalog, "merge", ver);
    dealState.catalog = nextCatalog;
    await saveCatalogToDevice(nextCatalog).catch(() => {});

    applyPickedProduct(name, `${spu} · 手动录入/更新`, sku, price);
    dEls.updateModal.classList.add("hidden");
  }

  function downloadCsvTemplate() {
    const csv =
      "\uFEFFSPU系列名称,SKU编码,中文品名,人民币结算价(CNY),品类\n" +
      "旗舰支架壳系列,DEMO-CASE-001,旗舰磁吸支架壳-6.9寸-黑色,85.00,手机壳\n" +
      "高清钢化膜系列,DEMO-FILM-002,高清全屏保护膜-6.9寸(两片装),16.00,保护膜\n";
    triggerDownload(csv, "极速汇率-新品与结算价导入模板.csv", "text/csv;charset=utf-8");
  }

  function exportLocalBackupJson() {
    if (!dealState.catalog) return;
    triggerDownload(
      JSON.stringify(dealState.catalog),
      `极速汇率-产品结算价备份-${new Date().toISOString().slice(0, 10)}.swiftfx.json`,
      "application/json"
    );
  }

  function triggerDownload(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Event Bindings
  function bindDealEvents() {
    dEls.tabFxBtn.addEventListener("click", () => switchPrimaryView("fx"));
    dEls.tabDealBtn.addEventListener("click", () => switchPrimaryView("deal"));

    dEls.teamKeyUnlockBtn.addEventListener("click", () => {
      const val = extractKeyFromInputOrHash(dEls.teamKeyQuickInput.value);
      if (!val) {
        window.SwiftFXApp.showToast("请输入团队授权口令或粘贴飞书专属链接");
        return;
      }
      dealState.teamKey = val;
      checkCloudCatalogSync(true);
    });

    dEls.openUpdateCenterBtn.addEventListener("click", () => openUpdateCenter("cloud"));
    dEls.selectedSpuBox.addEventListener("click", openSpuPicker);

    dEls.channelPresetBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ch-preset]");
      if (!btn) return;
      const preset = COUNTRY_CHANNEL_PRESETS.find((x) => x.id === btn.getAttribute("data-ch-preset"));
      if (!preset) return;

      // Convert current CNY selling price smoothly into the new country's local currency!
      const rates = window.SwiftFXApp.getEffectiveRates();
      const oldCnyToLoc = convertCurrency(1, "CNY", dealState.targetCurrency, rates);
      const oldLocVal = evaluateExpression(dealState.priceLocalExpr).value;
      const currentPriceCny = oldCnyToLoc > 0 ? oldLocVal / oldCnyToLoc : 0;

      dealState.channelPresetId = preset.id;
      dealState.targetCurrency = preset.currency;
      dealState.platformFeePct = String(preset.platformFeePct);
      dealState.returnCancelPct = String(preset.returnCancelPct);

      if (currentPriceCny > 0) {
        const newCnyToLoc = convertCurrency(1, "CNY", preset.currency, rates);
        const newMeta = CURRENCY_MAP[preset.currency] || { decimals: 2 };
        const newLoc = currentPriceCny * newCnyToLoc;
        dealState.priceLocalExpr = String(Number(newLoc.toFixed(newMeta.decimals === 0 ? 0 : 2)));
        dealState.lastEditedPriceSide = "local";
      }

      saveDealForm();
      renderDealAll();
    });

    dEls.dealCurrencySelect.addEventListener("change", (e) => {
      dealState.targetCurrency = e.target.value;
      dealState.channelPresetId = "";
      dealState.lastEditedPriceSide = "local";
      saveDealForm();
      renderDealAll();
    });

    function bindLiveField(inputEl, stateKey, side) {
      inputEl.addEventListener("input", (e) => {
        dealState[stateKey] = e.target.value;
        if (side) dealState.lastEditedPriceSide = side;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    bindLiveField(dEls.costCnyInput, "costCny");
    bindLiveField(dEls.priceLocalInput, "priceLocalExpr", "local");
    bindLiveField(dEls.priceCnyInput, "priceCnyExpr", "cny");
    bindLiveField(dEls.flatFeeInput, "flatFeeExpr");
    bindLiveField(dEls.kolCommInput, "kolCommissionPct");
    bindLiveField(dEls.sampleQtyInput, "sampleQty");
    bindLiveField(dEls.estOrdersInput, "estGrossOrders");
    bindLiveField(dEls.platFeeInput, "platformFeePct");
    bindLiveField(dEls.returnRateInput, "returnCancelPct");

    dEls.flatFeeCurrSelect.addEventListener("change", (e) => {
      dealState.flatFeeCurrency = e.target.value;
      saveDealForm();
      evaluateDealAndRender();
    });

    dEls.copyDealCardBtn.addEventListener("click", copyDealSummaryCard);

    // SPU Picker Modal
    dEls.closeSpuModal.addEventListener("click", () => dEls.spuModal.classList.add("hidden"));
    dEls.spuModal.addEventListener("click", (e) => {
      if (e.target === dEls.spuModal) dEls.spuModal.classList.add("hidden");
    });
    dEls.spuSearchInput.addEventListener("input", (e) => {
      dealState.pickerQuery = e.target.value;
      renderSpuPicker();
    });
    dEls.spuCatBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-spu-cat]");
      if (!btn) return;
      dealState.pickerCat = btn.getAttribute("data-spu-cat");
      dealState.expandedSpuIdx = null;
      renderSpuPicker();
    });

    dEls.spuListContainer.addEventListener("click", (e) => {
      const pmCard = e.target.closest("[data-pick-pm]");
      if (pmCard && dealState.catalog) {
        const pm = (dealState.catalog.pmSeries || []).find((x) => x.id === pmCard.getAttribute("data-pick-pm"));
        if (pm) {
          applyPickedProduct(pm.name, `系列基准价 · ${pm.spec || pm.cat}`, pm.id, pm.price);
        }
        return;
      }

      const skuCard = e.target.closest("[data-pick-sku]");
      if (skuCard) {
        applyPickedProduct(
          skuCard.getAttribute("data-pick-name"),
          `${skuCard.getAttribute("data-pick-ser")} · SKU: ${skuCard.getAttribute("data-pick-sku")}`,
          skuCard.getAttribute("data-pick-sku"),
          skuCard.getAttribute("data-pick-price")
        );
        return;
      }

      const toggleHead = e.target.closest("[data-toggle-spu]");
      if (toggleHead) {
        const idx = Number(toggleHead.getAttribute("data-toggle-spu"));
        const expanding = dealState.expandedSpuIdx !== idx;
        dealState.expandedSpuIdx = expanding ? idx : null;
        renderSpuPicker();
        if (expanding) {
          requestAnimationFrame(() => {
            const cardEl = dEls.spuListContainer.querySelector(`[data-spu-card="${idx}"]`);
            if (cardEl) {
              cardEl.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          });
        }
      }
    });

    // Update Center Modal
    dEls.closeUpdateModal.addEventListener("click", () => dEls.updateModal.classList.add("hidden"));
    dEls.updateModal.addEventListener("click", (e) => {
      if (e.target === dEls.updateModal) dEls.updateModal.classList.add("hidden");
    });
    dEls.updateTabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        dealState.updateTab = btn.getAttribute("data-utab");
        renderUpdateModalBody();
      });
    });

    // Re-compute Deal Desk automatically whenever live FX rates fluctuate/refresh!
    window.SwiftFXApp.onRatesUpdated(() => {
      if (dealState.activeView === "deal") {
        evaluateDealAndRender();
      }
    });

    // Check Cloud OTA updates automatically when app returns to foreground
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && dealState.teamKey && navigator.onLine !== false) {
        checkCloudCatalogSync(false);
      }
    });
  }

  function initDealDesk() {
    cacheDealDom();
    loadDealPersisted();
    bindDealEvents();
    switchPrimaryView(dealState.activeView);
    initCatalogStore();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initDealDesk);
  } else {
    initDealDesk();
  }
})();
