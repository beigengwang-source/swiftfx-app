// 极速汇率 (SwiftFX) v2.4 — Tab 2: KOL/KOC Deal-Desk UI, Red/Yellow Dual-Star Selector & Dual-Key Permission Controller
// Supports:
//   • Key A (Full Management Access): Full SPU/SKU settlement prices, unit/total gross profit, margins, break-even volume & ROAS
//   • Key B (Option 2 Strict Desensitized BD Access): Zero settlement prices, zero gross/net profit, zero break-even units;
//     only outputs Estimated Book ROAS vs Required Target ROAS Line + Feasibility Traffic-Light Verdict
//   • Red Stars (Domestic CN Top 5/10/15) × Yellow Stars (Selected Country Top 5/10/15)
//   • Stacked Country Policy Grid (Top) + Local Currency Selector (Bottom) — Zero Horizontal Swiping

(function () {
  const CLOUD_APP_URL = "https://beigengwang-source.github.io/swiftfx-app/";
  const CLOUD_SYNC_BASES = [
    "https://raw.githubusercontent.com/beigengwang-source/swiftfx-app/main/sync",
    "./sync",
    "https://cdn.jsdelivr.net/gh/beigengwang-source/swiftfx-app@main/sync"
  ];

  const DEAL_STORAGE_KEYS = {
    DEAL_FORM: "swiftfx_deal_form_v3",
    TEAM_KEY: "swiftfx_team_key_v1",
    ADMIN_LITE_KEY: "swiftfx_admin_lite_key_v1",
    SYNC_HASH: "swiftfx_catalog_hash_v2",
    ACTIVE_VIEW: "swiftfx_active_view_v1"
  };

  const {
    GLOBAL_CONTINENTS,
    GLOBAL_COUNTRIES,
    getGlobalCountry,
    getCountriesByContinent
  } = window.FXGlobalCountries;

  const CURRENCY_TO_COUNTRY = {
    VND: { code: "VN", name: "越南", flag: "🇻🇳" },
    MYR: { code: "MY", name: "马来", flag: "🇲🇾" },
    IDR: { code: "ID", name: "印尼", flag: "🇮🇩" },
    PHP: { code: "PH", name: "菲律宾", flag: "🇵🇭" },
    SGD: { code: "SG", name: "新加坡", flag: "🇸🇬" },
    THB: { code: "TH", name: "泰国", flag: "🇹🇭" },
    INR: { code: "IN", name: "印度", flag: "🇮🇳" },
    BRL: { code: "BR", name: "巴西", flag: "🇧🇷" },
    RUB: { code: "RU", name: "俄罗斯", flag: "🇷🇺" },
    GBP: { code: "GB", name: "英国", flag: "🇬🇧" },
    USD: { code: "US", name: "通用", flag: "🌐" }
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
    DEFAULT_PRICE_MARKETS,
    getPriceMarketMeta,
    resolveProductCountryPrice,
    COUNTRY_CHANNEL_PRESETS,
    calculateKolDeal,
    calculateKolDealLite,
    encryptDualPermissionPacks,
    inferProductCategory,
    parseCsvRows,
    parseXlsxBuffer,
    buildCatalogFromRows,
    decryptCatalogWithPasscode,
    saveCatalogToDevice,
    loadCatalogFromDevice
  } = window.FXDealEngine;

  const dealState = {
    activeView: "fx",
    catalog: null,
    teamKey: "",
    adminLiteKey: "",
    syncHash: "",
    isCloudSyncing: false,
    isPublishing: false,
    continentId: "asia",
    countryCode: "VN",
    targetCurrency: "VND",
    selectedTitle: "请先解锁或选择产品系列",
    selectedSub: "点此从 SPU 产品库中检索带入",
    selectedCode: "DEMO-01",
    selectedSpuIdx: null,
    selectedPmId: null,
    costSourceMarket: "auto", // "auto" (follow operating country Pro Max) | marketCode ("VN","CN","US"...) | "ALL" | "PM_BENCH" | "custom"
    selectedCnTier: 0,
    selectedCTiers: {},
    selectedGuardRef: 95,
    costCny: "91",
    priceLocalExpr: "890000",
    priceCnyExpr: "",
    lastEditedPriceSide: "local",
    platformFeePct: "22",
    returnCancelPct: "15",
    flatFeeExpr: "5000000",
    flatFeeCurrency: "VND",
    kolCommissionPct: "10",
    adBoostMode: "pct", // "pct" | "amount"
    kolAdBoostPct: "10",
    kolAdBoostAmtExpr: "",
    adBoostCurrency: "VND",
    dealScene: "single_kol", // "single_kol" | "live_session" | "batch_video"
    creatorCount: "1",
    subsidyMode: "pct", // "pct" | "amount"
    totalSubsidyPct: "0",
    totalSubsidyAmtExpr: "0",
    brandSubsidySharePct: "50",
    sampleQty: "1",
    estGrossOrders: "80",
    // SPU Picker state
    pickerCat: "hot",
    pickerQuery: "",
    pickerPriceMarket: "auto",
    expandedSpuIdx: null,
    // Update Modal tab
    updateTab: "cloud"
  };

  const dEls = {};
  const accessListeners = [];
  const viewListeners = [];
  const countrySyncListeners = [];

  function notifyCountrySynced(code) {
    for (const fn of countrySyncListeners) {
      try { fn(code); } catch (_) {}
    }
  }

  function notifyAccessChanged() {
    const role = getAccessRole();
    for (const fn of accessListeners) {
      try { fn(role, dealState.catalog); } catch (_) {}
    }
  }

  function cacheDealDom() {
    dEls.primaryNavSegment = document.getElementById("primaryNavSegment");
    dEls.tabFxBtn = document.getElementById("tabFxBtn");
    dEls.tabDealBtn = document.getElementById("tabDealBtn");
    dEls.tabVcBtn = document.getElementById("tabVcBtn");
    dEls.fxSubToolbar = document.getElementById("fxSubToolbar");
    dEls.fxWorkspace = document.getElementById("fxWorkspace");
    dEls.dealWorkspace = document.getElementById("dealWorkspace");
    dEls.vcWorkspace = document.getElementById("vcWorkspace");

    dEls.managerRoleHint = document.getElementById("managerRoleHint");
    dEls.dealContinentSelect = document.getElementById("dealContinentSelect");
    dEls.dealCountrySelect = document.getElementById("dealCountrySelect");
    dEls.dealCurrencySelect = document.getElementById("dealCurrencySelect");
    dEls.currencyLiveRatePill = document.getElementById("currencyLiveRatePill");

    dEls.unlockBanner = document.getElementById("unlockBanner");
    dEls.teamKeyQuickInput = document.getElementById("teamKeyQuickInput");
    dEls.teamKeyUnlockBtn = document.getElementById("teamKeyUnlockBtn");
    dEls.catalogStatusText = document.getElementById("catalogStatusText");
    dEls.openUpdateCenterBtn = document.getElementById("openUpdateCenterBtn");

    dEls.selectedSpuBox = document.getElementById("selectedSpuBox");
    dEls.spuTitleText = document.getElementById("spuTitleText");
    dEls.selectedStarRow = document.getElementById("selectedStarRow");
    dEls.spuSubText = document.getElementById("spuSubText");
    dEls.costFieldWrap = document.getElementById("costFieldWrap");
    dEls.dealCostSourceWrap = document.getElementById("dealCostSourceWrap");
    dEls.dealCostSourceSelect = document.getElementById("dealCostSourceSelect");
    dEls.dealResetAutoCostBtn = document.getElementById("dealResetAutoCostBtn");
    dEls.dealCostSourceBadge = document.getElementById("dealCostSourceBadge");
    dEls.costCnyInput = document.getElementById("costCnyInput");
    dEls.costLocalHint = document.getElementById("costLocalHint");

    dEls.priceLocalInput = document.getElementById("priceLocalInput");
    dEls.priceLocalLabel = document.getElementById("priceLocalLabel");
    dEls.priceLocalMag = document.getElementById("priceLocalMag");
    dEls.priceCnyInput = document.getElementById("priceCnyInput");
    dEls.multipleHint = document.getElementById("multipleHint");

    dEls.dealSceneBar = document.getElementById("dealSceneBar");
    dEls.creatorCountRow = document.getElementById("creatorCountRow");
    dEls.creatorCountLabel = document.getElementById("creatorCountLabel");
    dEls.creatorCountInput = document.getElementById("creatorCountInput");
    dEls.creatorBatchHint = document.getElementById("creatorBatchHint");

    dEls.subsidyQuickBar = document.getElementById("subsidyQuickBar");
    dEls.totalSubsidyPctInput = document.getElementById("totalSubsidyPctInput");
    dEls.totalSubsidyAmtInput = document.getElementById("totalSubsidyAmtInput");
    dEls.brandSubsidyShareInput = document.getElementById("brandSubsidyShareInput");
    dEls.platSubsidyShareBadge = document.getElementById("platSubsidyShareBadge");
    dEls.subsidyLiveHint = document.getElementById("subsidyLiveHint");

    dEls.kolQuickModeBar = document.getElementById("kolQuickModeBar");
    dEls.flatFeeLabel = document.getElementById("flatFeeLabel");
    dEls.flatFeeInput = document.getElementById("flatFeeInput");
    dEls.flatFeeCurrSelect = document.getElementById("flatFeeCurrSelect");
    dEls.flatFeeConvertHint = document.getElementById("flatFeeConvertHint");
    dEls.kolAdBoostPctInput = document.getElementById("kolAdBoostPctInput");
    dEls.kolAdBoostAmtInput = document.getElementById("kolAdBoostAmtInput");
    dEls.kolAdBoostCurrSelect = document.getElementById("kolAdBoostCurrSelect");
    dEls.kolAdBoostHint = document.getElementById("kolAdBoostHint");
    dEls.kolCommInput = document.getElementById("kolCommInput");
    dEls.sampleQtyLabel = document.getElementById("sampleQtyLabel");
    dEls.sampleQtyInput = document.getElementById("sampleQtyInput");
    dEls.estOrdersLabel = document.getElementById("estOrdersLabel");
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
    dEls.spuPriceMarketBar = document.getElementById("spuPriceMarketBar");
    dEls.spuPriceMarketSelect = document.getElementById("spuPriceMarketSelect");
    dEls.spuStarLegend = document.getElementById("spuStarLegend");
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

  function getAccessRole() {
    if (!dealState.catalog) return "none";
    return dealState.catalog.accessRole === "lite" ? "lite" : "full";
  }

  function isFullAccess() {
    return getAccessRole() === "full";
  }

  function getCurrentCountryInfo() {
    if (dealState.countryCode) {
      const c = getGlobalCountry(dealState.countryCode);
      if (c) {
        return { code: c.code, name: c.name, flag: c.flag };
      }
    }
    return CURRENCY_TO_COUNTRY[dealState.targetCurrency] || {
      code: dealState.targetCurrency.slice(0, 2),
      name: (CURRENCY_MAP[dealState.targetCurrency] && CURRENCY_MAP[dealState.targetCurrency].name) || dealState.targetCurrency,
      flag: (CURRENCY_MAP[dealState.targetCurrency] && CURRENCY_MAP[dealState.targetCurrency].flag) || "🌍"
    };
  }

  function buildGroupedCountryOptionsHtml(continentId, selectedCode) {
    const list = getCountriesByContinent(continentId);
    const groups = [];
    const byGroup = {};
    for (const c of list) {
      const g = c.subRegion || "";
      if (!byGroup[g]) {
        byGroup[g] = [];
        groups.push(g);
      }
      byGroup[g].push(c);
    }
    if (groups.length <= 1) {
      return list
        .map(
          (c) =>
            `<option value="${c.code}" ${c.code === selectedCode ? "selected" : ""}>${c.flag} ${c.name} (${c.currency})</option>`
        )
        .join("");
    }
    return groups
      .map(
        (g) =>
          `<optgroup label="${escapeHtml(g)}">${byGroup[g]
            .map(
              (c) =>
                `<option value="${c.code}" ${c.code === selectedCode ? "selected" : ""}>${c.flag} ${c.name} (${c.currency})</option>`
            )
            .join("")}</optgroup>`
      )
      .join("");
  }

  function getCatalogPriceMarkets() {
    if (dealState.catalog && Array.isArray(dealState.catalog.priceMarkets) && dealState.catalog.priceMarkets.length > 0) {
      return dealState.catalog.priceMarkets;
    }
    return DEFAULT_PRICE_MARKETS;
  }

  function findBoundCatalogItem(spuIdx, pmId, code, title) {
    const cat = dealState.catalog;
    if (!cat || !isFullAccess()) return null;
    if (pmId) {
      const pm = (cat.pmSeries || []).find((x) => x.id === pmId);
      if (pm) return { kind: "pm", item: pm };
    }
    if (spuIdx !== null && spuIdx !== undefined && spuIdx !== "" && Number.isFinite(Number(spuIdx))) {
      const s = (cat.spuList || [])[Number(spuIdx)];
      if (s) return { kind: "spu", item: s };
    }
    if (code && /^PM-\d+$/.test(String(code))) {
      const pm = (cat.pmSeries || []).find((x) => x.id === code);
      if (pm) return { kind: "pm", item: pm };
    }
    if (title) {
      const cleanT = String(title).trim();
      const sByName = (cat.spuList || []).find((s) => s.name === cleanT || s.rawName === cleanT);
      if (sByName) return { kind: "spu", item: sByName };
      const pmByName = (cat.pmSeries || []).find((x) => x.name === cleanT);
      if (pmByName) return { kind: "pm", item: pmByName };
    }
    if (code && code !== "DEMO-01") {
      const sByRep = (cat.spuList || []).find((s) => s.repSku === code);
      if (sByRep) return { kind: "spu", item: sByRep };
      const skuHit = (cat.skus || []).find((r) => r[0] === code);
      if (skuHit && (cat.spuList || [])[skuHit[2]]) {
        return { kind: "spu", item: cat.spuList[skuHit[2]] };
      }
    }
    return null;
  }

  function buildCostSourceSelectHtml(boundWrap, operatingCountryCode, currentSourceMarket, currentCostStr) {
    const opInfo = getGlobalCountry(operatingCountryCode) || getCurrentCountryInfo();
    const src = currentSourceMarket || "auto";
    const item = boundWrap ? boundWrap.item : null;
    const cPrices = (item && item.cPrices) || {};
    const markets = getCatalogPriceMarkets();

    let html = "";
    const autoRes = item ? resolveProductCountryPrice(item, opInfo.code, "auto") : null;
    const autoLabel = autoRes
      ? autoRes.isExactCountry
        ? `📍 跟随所在国 (${autoRes.matchedMarketFlag}${autoRes.matchedMarketName} · ${autoRes.model} · ¥${autoRes.price.toFixed(2)})`
        : `📍 跟随所在国 (${opInfo.flag}${opInfo.name} → ${autoRes.matchedMarketFlag}${autoRes.matchedMarketName} · ¥${autoRes.price.toFixed(2)})`
      : `📍 跟随所在国 (${opInfo.flag}${opInfo.name} · 默认带出 Pro Max 结算价)`;

    html += `<option value="auto" ${src === "auto" ? "selected" : ""}>${escapeHtml(autoLabel)}</option>`;

    if (src === "custom") {
      const cTxt = currentCostStr ? `¥${currentCostStr}` : "自定义";
      html += `<option value="custom" selected>✏️ 当前手填 / 指定单品结算价 (${escapeHtml(cTxt)})</option>`;
    }

    if (item && (item.pmBenchmarkPrice || (boundWrap && boundWrap.kind === "pm" && item.price))) {
      const bp = Number(item.pmBenchmarkPrice || item.price);
      html += `<option value="PM_BENCH" ${src === "PM_BENCH" ? "selected" : ""}>⭐ 产品立项基准价 — ¥${bp.toFixed(2)}</option>`;
    }

    if (item) {
      const availByGroup = {};
      const unavailList = [];
      for (const m of markets) {
        const b = cPrices[m.code];
        if (b && Number(b.p) > 0) {
          const g = m.group || "可选国家/区域结算价";
          if (!availByGroup[g]) availByGroup[g] = [];
          availByGroup[g].push({ m, b });
        } else {
          unavailList.push(m);
        }
      }

      for (const [gName, entries] of Object.entries(availByGroup)) {
        html += `<optgroup label="✅ ${escapeHtml(gName)} (可选该款 Pro Max 结算价)">`;
        for (const { m, b } of entries) {
          const mTag = b.m || (b.pm ? "Pro Max" : "标准");
          const lbl = `${m.flag} ${m.name} — ¥${Number(b.p).toFixed(2)} (${mTag} · ${b.n}款)`;
          html += `<option value="${m.code}" ${src === m.code ? "selected" : ""}>${escapeHtml(lbl)}</option>`;
        }
        html += `</optgroup>`;
      }

      const allP = Number(item.medP || item.repPrice || item.price || 0);
      if (allP > 0) {
        const allM = item.defModel || (item.isPM ? "Pro Max" : "标准");
        html += `<optgroup label="📊 全库汇总基准">`;
        html += `<option value="ALL" ${src === "ALL" ? "selected" : ""}>📊 全库全国家基准 — ¥${allP.toFixed(2)} (${escapeHtml(allM)} · ${item.count || 1}款)</option>`;
        html += `</optgroup>`;
      }

      if (unavailList.length > 0) {
        html += `<optgroup label="⚪ 该系列暂无独立建档的国家 (选后自动回退区域/通用)">`;
        for (const m of unavailList) {
          html += `<option value="${m.code}" ${src === m.code ? "selected" : ""}>${m.flag} ${escapeHtml(m.name)}（该款暂无独立码）</option>`;
        }
        html += `</optgroup>`;
      }
    } else {
      const byGroup = {};
      for (const m of markets) {
        const g = m.group || "可选国家/区域";
        if (!byGroup[g]) byGroup[g] = [];
        byGroup[g].push(m);
      }
      for (const [gName, list] of Object.entries(byGroup)) {
        html += `<optgroup label="${escapeHtml(gName)}">`;
        for (const m of list) {
          html += `<option value="${m.code}" ${src === m.code ? "selected" : ""}>${m.flag} ${escapeHtml(m.name)}结算价</option>`;
        }
        html += `</optgroup>`;
      }
      html += `<option value="ALL" ${src === "ALL" ? "selected" : ""}>📊 全库全国家基准结算价</option>`;
    }

    return html;
  }

  function buildPickerMarketSelectHtml(operatingCountryCode, currentPickerMarket) {
    const opInfo = getGlobalCountry(operatingCountryCode) || getCurrentCountryInfo();
    const pmkt = currentPickerMarket || "auto";
    const markets = getCatalogPriceMarkets();
    let html = `<option value="auto" ${pmkt === "auto" ? "selected" : ""}>📍 跟随所在国家（${opInfo.flag} ${escapeHtml(opInfo.name)} · 默认 Pro Max）</option>`;
    const byGroup = {};
    for (const m of markets) {
      const g = m.group || "其他国家/区域";
      if (!byGroup[g]) byGroup[g] = [];
      byGroup[g].push(m);
    }
    for (const [gName, list] of Object.entries(byGroup)) {
      html += `<optgroup label="${escapeHtml(gName)}">`;
      for (const m of list) {
        html += `<option value="${m.code}" ${pmkt === m.code ? "selected" : ""}>${m.flag} 按【${escapeHtml(m.name)}】结算价查看并带入 (默认 Pro Max)</option>`;
      }
      html += `</optgroup>`;
    }
    html += `<option value="ALL" ${pmkt === "ALL" ? "selected" : ""}>📊 按【全库全国家基准】查看并带入 (默认 Pro Max)</option>`;
    return html;
  }

  function formatCostSourceBadgeInfo(boundWrap, operatingCountryCode, sourceMarket, currentCostStr) {
    const opInfo = getGlobalCountry(operatingCountryCode) || getCurrentCountryInfo();
    const src = sourceMarket || "auto";
    if (!boundWrap || !boundWrap.item) {
      return {
        text: `当前尚未绑定具体 SPU；点上方「🔍 选 SPU」将默认带出 ${opInfo.flag}${opInfo.name} Pro Max 结算价`,
        cls: "cost-source-hint",
        showReset: src !== "auto"
      };
    }
    if (src === "custom") {
      return {
        text: `✏️ 当前为手填算式或指定单条 SKU 结算价（¥${currentCostStr || "--"}）；点右上角「↺ 回所在国」可恢复 ${opInfo.flag}${opInfo.name} Pro Max 默认价`,
        cls: "cost-source-hint override",
        showReset: true
      };
    }
    const res = resolveProductCountryPrice(boundWrap.item, opInfo.code, src);
    if (!res) {
      return { text: "可手填结算价或切换其他国家版本", cls: "cost-source-hint", showReset: src !== "auto" };
    }
    const rangePart = res.min !== res.max ? ` · 该国区间 ¥${res.min.toFixed(2)}~¥${res.max.toFixed(2)}` : "";
    const skuPart = res.sku ? ` · 代表码 ${res.sku}` : "";
    if (res.fallbackFromUnavailable) {
      const reqMeta = getPriceMarketMeta(res.fallbackFromUnavailable);
      return {
        text: `ℹ️ 【${reqMeta.flag}${reqMeta.name}】暂无该系列独立码，已自动回退采用【${res.matchedMarketFlag}${res.matchedMarketName} · ${res.model}】¥${res.price.toFixed(2)}${skuPart}`,
        cls: "cost-source-hint override",
        showReset: src !== "auto"
      };
    }
    if (src !== "auto" && res.matchedMarketCode !== opInfo.code) {
      return {
        text: `🔀 跨国选用【${res.matchedMarketFlag}${res.matchedMarketName} · ${res.model}】结算价 ¥${res.price.toFixed(2)}（当前经营国：${opInfo.flag}${opInfo.name}${rangePart}）`,
        cls: "cost-source-hint override",
        showReset: true
      };
    }
    if (res.isExactCountry) {
      return {
        text: `📍 已默认带出所在国【${res.matchedMarketFlag}${res.matchedMarketName} · ${res.model}】结算价 ¥${res.price.toFixed(2)}（共 ${res.count} 款${rangePart}${skuPart}）`,
        cls: "cost-source-hint exact",
        showReset: src !== "auto"
      };
    }
    return {
      text: `🌐 ${opInfo.flag}${opInfo.name}暂无该款独立国别码，已自动带出【${res.matchedMarketFlag}${res.matchedMarketName} · ${res.model}】结算价 ¥${res.price.toFixed(2)}${skuPart}（可在上方切换其他国家）`,
      cls: "cost-source-hint",
      showReset: src !== "auto"
    };
  }

  function refreshDealBoundCostForCountryOrSource() {
    if (!isFullAccess()) return;
    if (dealState.costSourceMarket === "custom") return;
    const bound = findBoundCatalogItem(
      dealState.selectedSpuIdx,
      dealState.selectedPmId,
      dealState.selectedCode,
      dealState.selectedTitle
    );
    if (!bound) return;
    if (bound.kind === "spu") dealState.selectedSpuIdx = bound.item.idx;
    if (bound.kind === "pm") dealState.selectedPmId = bound.item.id;
    const res = resolveProductCountryPrice(bound.item, dealState.countryCode, dealState.costSourceMarket);
    if (res && res.price > 0) {
      dealState.costCny = String(res.price);
      if (res.sku) dealState.selectedCode = res.sku;
      dealState.selectedSub = `${bound.item.cat} · ${res.matchedMarketFlag}${res.matchedMarketName} (${res.model})${res.sku ? " · " + res.sku : ""}`;
    }
  }

  function applyCountryInDeal(newCountryCode, fromExternalSync) {
    const cObj = getGlobalCountry(newCountryCode);
    if (!cObj) return;

    const rates = window.SwiftFXApp.getEffectiveRates();
    const oldPriceCnyToLoc = convertCurrency(1, "CNY", dealState.targetCurrency, rates);
    const oldLocVal = evaluateExpression(dealState.priceLocalExpr).value;
    const currentPriceCny = oldPriceCnyToLoc > 0 ? oldLocVal / oldPriceCnyToLoc : 0;

    const oldFlatVal = evaluateExpression(dealState.flatFeeExpr).value;
    const oldFlatCny =
      oldFlatVal > 0 ? convertCurrency(oldFlatVal, dealState.flatFeeCurrency || dealState.targetCurrency, "CNY", rates) : 0;

    dealState.continentId = cObj.continent;
    dealState.countryCode = cObj.code;
    dealState.targetCurrency = cObj.currency;

    // Strictly auto-set BOTH flat-fee currency AND ad-boost currency to the selected country's LOCAL currency!
    dealState.flatFeeCurrency = cObj.currency;
    dealState.adBoostCurrency = cObj.currency;

    // Auto-populate industry benchmarks for this country
    dealState.platformFeePct = String(cObj.platformFeePct);
    dealState.returnCancelPct = String(cObj.returnCancelPct);
    dealState.kolCommissionPct = String(cObj.kolCommissionPct);
    dealState.adBoostMode = "pct";
    dealState.kolAdBoostPct = String(cObj.kolAdBoostPct);

    const newCnyToLoc = convertCurrency(1, "CNY", cObj.currency, rates);
    const newMeta = CURRENCY_MAP[cObj.currency] || { decimals: 2 };
    const dec = newMeta.decimals === 0 ? 0 : 2;

    if (currentPriceCny > 0 && newCnyToLoc > 0) {
      const newLoc = currentPriceCny * newCnyToLoc;
      dealState.priceLocalExpr = String(Number(newLoc.toFixed(dec)));
      dealState.lastEditedPriceSide = "local";
    } else {
      dealState.priceLocalExpr = String(cObj.defaultSamplePriceLocal || 100);
      dealState.lastEditedPriceSide = "local";
    }

    if (oldFlatVal <= 0) {
      dealState.flatFeeExpr = "0";
    } else if (oldFlatCny > 0 && newCnyToLoc > 0) {
      const newFlatLoc = oldFlatCny * newCnyToLoc;
      dealState.flatFeeExpr = String(Number(newFlatLoc.toFixed(dec)));
    } else {
      dealState.flatFeeExpr = String(cObj.defaultFlatFeeLocal || 300);
    }

    // Auto-update settlement price to the newly selected country's Pro Max price (unless user locked another country or custom cost!)
    refreshDealBoundCostForCountryOrSource();

    saveDealForm();
    renderDealAll();

    if (!fromExternalSync) {
      notifyCountrySynced(cObj.code);
    }
  }

  function renderStarBadgesHtml(cnTier, cTiers, countryInfo) {
    const cInfo = countryInfo || getCurrentCountryInfo();
    const localTier = (cTiers && cTiers[cInfo.code]) || 0;
    const badges = [];

    if (localTier > 0) {
      const stars = "★".repeat(localTier);
      const topLabel = localTier === 3 ? "TOP5" : localTier === 2 ? "TOP10" : "TOP15";
      badges.push(`<span class="badge-star-local" title="${cInfo.name}本国实盘热销 ${topLabel}">${stars} ${escapeHtml(cInfo.name)}${topLabel}</span>`);
    }

    if (cnTier > 0) {
      const stars = "★".repeat(cnTier);
      const topLabel = cnTier === 3 ? "TOP5" : cnTier === 2 ? "TOP10" : "TOP15";
      badges.push(`<span class="badge-star-cn" title="国内大盘热销 ${topLabel}">${stars} 国内${topLabel}</span>`);
    }

    return badges.join("");
  }

  function extractKeyFromInputOrHash(str) {
    if (!str) return "";
    const trimmed = String(str).trim();
    const match = trimmed.match(/(?:teamkey|fullkey|roikey)=([^&#\s]+)/i);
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
      if (window.location.hash && /(?:teamkey|fullkey|roikey)=/i.test(window.location.hash)) {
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
      dealState.adminLiteKey =
        localStorage.getItem(DEAL_STORAGE_KEYS.ADMIN_LITE_KEY) ||
        window.__SWIFTFX_ADMIN_DEFAULT_LITE_KEY__ ||
        "";
      dealState.syncHash = localStorage.getItem(DEAL_STORAGE_KEYS.SYNC_HASH) || "";

      const savedView = localStorage.getItem(DEAL_STORAGE_KEYS.ACTIVE_VIEW);
      if (savedView === "fx" || savedView === "deal" || savedView === "vc") {
        dealState.activeView = savedView;
      }

      const savedForm = JSON.parse(localStorage.getItem(DEAL_STORAGE_KEYS.DEAL_FORM) || "null");
      if (savedForm && typeof savedForm === "object") {
        Object.assign(dealState, savedForm);
        if (dealState.countryCode) {
          const c = getGlobalCountry(dealState.countryCode);
          if (c) dealState.continentId = c.continent;
        }
      }
    } catch (_) {}
  }

  function saveDealForm() {
    try {
      localStorage.setItem(
        DEAL_STORAGE_KEYS.DEAL_FORM,
        JSON.stringify({
          continentId: dealState.continentId,
          countryCode: dealState.countryCode,
          targetCurrency: dealState.targetCurrency,
          selectedTitle: dealState.selectedTitle,
          selectedSub: dealState.selectedSub,
          selectedCode: dealState.selectedCode,
          selectedSpuIdx: dealState.selectedSpuIdx,
          selectedPmId: dealState.selectedPmId,
          costSourceMarket: isFullAccess() ? dealState.costSourceMarket : "auto",
          selectedCnTier: dealState.selectedCnTier,
          selectedCTiers: dealState.selectedCTiers,
          selectedGuardRef: dealState.selectedGuardRef,
          costCny: isFullAccess() ? dealState.costCny : "",
          priceLocalExpr: dealState.priceLocalExpr,
          platformFeePct: dealState.platformFeePct,
          returnCancelPct: dealState.returnCancelPct,
          flatFeeExpr: dealState.flatFeeExpr,
          flatFeeCurrency: dealState.flatFeeCurrency,
          kolCommissionPct: dealState.kolCommissionPct,
          adBoostMode: dealState.adBoostMode,
          kolAdBoostPct: dealState.kolAdBoostPct,
          kolAdBoostAmtExpr: dealState.kolAdBoostAmtExpr,
          adBoostCurrency: dealState.adBoostCurrency,
          dealScene: dealState.dealScene,
          creatorCount: dealState.creatorCount,
          subsidyMode: dealState.subsidyMode,
          totalSubsidyPct: dealState.totalSubsidyPct,
          totalSubsidyAmtExpr: dealState.totalSubsidyAmtExpr,
          brandSubsidySharePct: dealState.brandSubsidySharePct,
          sampleQty: dealState.sampleQty,
          estGrossOrders: dealState.estGrossOrders
        })
      );
    } catch (_) {}
  }

  function applyDefaultProductFromCatalog(cat) {
    if (!cat) return;
    if (dealState.selectedCode === "DEMO-01" || (!isFullAccess() && !(dealState.selectedGuardRef > 0))) {
      // Pick top dual-starred SPU series first!
      const topSpu =
        (cat.spuList || []).find((s) => s.cnTier === 3 && s.cTiers && s.cTiers.VN === 3) ||
        (cat.spuList || [])[0];
      if (topSpu) {
        dealState.selectedTitle = topSpu.name;
        dealState.selectedSpuIdx = topSpu.idx;
        dealState.selectedPmId = null;
        dealState.costSourceMarket = "auto";
        dealState.selectedCnTier = topSpu.cnTier || 0;
        dealState.selectedCTiers = topSpu.cTiers || {};
        if (cat.accessRole === "lite") {
          dealState.selectedSub = `${topSpu.cat} · 主力系列`;
          dealState.selectedCode = topSpu.repSku || `SPU-${topSpu.idx}`;
          dealState.selectedGuardRef = topSpu.guardRef || 95;
          dealState.costCny = "";
        } else {
          const res = resolveProductCountryPrice(topSpu, dealState.countryCode, "auto");
          dealState.costCny = String((res && res.price) || topSpu.medP || topSpu.repPrice || 85);
          dealState.selectedCode = (res && res.sku) || topSpu.repSku || `SPU-${topSpu.idx}`;
          dealState.selectedSub = res
            ? `${topSpu.cat} · ${res.matchedMarketFlag}${res.matchedMarketName} (${res.model}) · ${dealState.selectedCode}`
            : `${topSpu.cat} · 主力系列`;
        }
      }
    } else if (cat.accessRole !== "lite") {
      refreshDealBoundCostForCountryOrSource();
    }
  }

  // Load local catalog (compare timestamps between Mac preload & IndexedDB so newer build always wins)
  async function initCatalogStore() {
    const preloaded =
      window.__SWIFTFX_PRELOADED_CATALOG__ &&
      window.__SWIFTFX_PRELOADED_CATALOG__.schema === "swiftfx-product-pack-v1"
        ? Object.assign({ accessRole: "full" }, window.__SWIFTFX_PRELOADED_CATALOG__)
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

    applyDefaultProductFromCatalog(dealState.catalog);
    renderDealAll();

    if (dealState.teamKey) {
      checkCloudCatalogSync(false);
    }
  }

  // Dual-Key Cloud OTA Sync (Tries Full Pack first, then Lite Desensitized Pack!)
  async function checkCloudCatalogSync(manual) {
    if (dealState.isCloudSyncing) return;
    if (!dealState.teamKey) {
      if (manual) window.SwiftFXApp.showToast("请先输入授权密钥或点飞书专属链接");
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
        if (meta && (meta.schema === "swiftfx-cloud-meta-v2" || meta.schema === "swiftfx-cloud-meta-v1")) {
          if (!bestMeta || String(meta.updatedAt) > String(bestMeta.updatedAt)) {
            bestMeta = meta;
            bestBase = base;
          }
          if (base.includes("raw.githubusercontent.com")) break;
        }
      } catch (_) {}
    }

    if (!bestMeta) {
      dealState.isCloudSyncing = false;
      renderCatalogHeaderStatus();
      if (manual) window.SwiftFXApp.showToast("暂未连上云端同步源，已使用本地缓存库");
      return;
    }

    const currRole = getAccessRole();
    const expectedHash =
      currRole === "lite"
        ? bestMeta.liteHash
        : currRole === "full"
        ? bestMeta.fullHash || bestMeta.hash
        : null;

    if (dealState.catalog && expectedHash && dealState.syncHash === expectedHash && !manual) {
      dealState.isCloudSyncing = false;
      renderCatalogHeaderStatus();
      return;
    }

    // Never let an older cloud snapshot overwrite a newer locally preloaded/imported catalog during auto-sync!
    if (
      !manual &&
      dealState.catalog &&
      dealState.catalog.exportedAt &&
      bestMeta.updatedAt &&
      new Date(bestMeta.updatedAt).getTime() <= new Date(dealState.catalog.exportedAt).getTime()
    ) {
      dealState.isCloudSyncing = false;
      renderCatalogHeaderStatus();
      return;
    }

    // Candidate encrypted endpoints: dual-pack v2 (catalog-full.enc.json & catalog-lite.enc.json) + v1 fallback
    const candidates = [
      { file: "catalog-full.enc.json", role: "full", hash: bestMeta.fullHash || bestMeta.hash },
      { file: "catalog-lite.enc.json", role: "lite", hash: bestMeta.liteHash },
      { file: "catalog.enc.json", role: "full", hash: bestMeta.hash }
    ];

    let unlocked = null;
    let matchedHash = "";

    for (const cand of candidates) {
      if (!cand.hash) continue;
      try {
        const encObj = await fetchFn(`${bestBase}/${cand.file}?t=${bust}`, 8500);
        const encStr = typeof encObj === "string" ? encObj : JSON.stringify(encObj);
        const dec = await decryptCatalogWithPasscode(encStr, dealState.teamKey);
        dec.accessRole = dec.accessRole || cand.role;
        unlocked = dec;
        matchedHash = cand.hash;
        break;
      } catch (_) {
        // Key does not match this tier; try next tier!
      }
    }

    dealState.isCloudSyncing = false;

    if (unlocked) {
      dealState.catalog = unlocked;
      dealState.syncHash = matchedHash;
      localStorage.setItem(DEAL_STORAGE_KEYS.TEAM_KEY, dealState.teamKey);
      localStorage.setItem(DEAL_STORAGE_KEYS.SYNC_HASH, matchedHash);
      await saveCatalogToDevice(unlocked).catch(() => {});

      // Reset selected product cleanly so proper role fields populate
      dealState.selectedCode = "DEMO-01";
      applyDefaultProductFromCatalog(unlocked);
      saveDealForm();

      const roleName = unlocked.accessRole === "lite" ? "🔒 一线谈单脱敏权限" : "🔑 全权限管理模式";
      window.SwiftFXApp.showToast(`✨ 已同步最新产品库（${roleName}）`);
    } else if (manual) {
      window.SwiftFXApp.showToast("密钥不正确，请核对管理密钥或一线谈单密钥");
    }

    renderDealAll();
    if (!dEls.updateModal.classList.contains("hidden")) {
      renderUpdateModalBody();
    }
  }

  // Native macOS 1-Click Dual-Key Cloud Encrypted Publisher
  window.__onNativeCloudPublishResult = function (ok, message) {
    dealState.isPublishing = false;
    if (ok) {
      window.SwiftFXApp.showToast("✅ 全权限包与一线脱敏包已同步加密上传！团队打开即自动更新");
    } else {
      window.SwiftFXApp.showToast(`发布异常：${message || "请检查网络与 GitHub 授权"}`);
    }
    if (!dEls.updateModal.classList.contains("hidden")) {
      renderUpdateModalBody();
    }
  };

  async function publishDualCatalogToCloudFromMac() {
    if (!isMacNativeAdmin() || !isFullAccess()) {
      window.SwiftFXApp.showToast("云端双包发布仅在管理员 Mac 全权限客户端可用");
      return;
    }
    const fullKeyEl = document.getElementById("adminFullKeyInput");
    const liteKeyEl = document.getElementById("adminLiteKeyInput");
    const fullKey = (fullKeyEl && fullKeyEl.value.trim()) || dealState.teamKey;
    const liteKey = (liteKeyEl && liteKeyEl.value.trim()) || dealState.adminLiteKey;

    if (!fullKey || fullKey.length < 4 || !liteKey || liteKey.length < 4) {
      window.SwiftFXApp.showToast("全权限密钥与脱敏密钥均需至少 4 位字符");
      return;
    }
    if (fullKey === liteKey) {
      window.SwiftFXApp.showToast("全权限密钥与一线脱敏密钥不能相同，请区分设置！");
      return;
    }

    const verInput = document.getElementById("adminVersionInput");
    if (verInput && verInput.value.trim()) {
      dealState.catalog.version = verInput.value.trim();
    }

    dealState.teamKey = fullKey;
    dealState.adminLiteKey = liteKey;
    localStorage.setItem(DEAL_STORAGE_KEYS.TEAM_KEY, fullKey);
    localStorage.setItem(DEAL_STORAGE_KEYS.ADMIN_LITE_KEY, liteKey);
    dealState.isPublishing = true;
    renderUpdateModalBody();

    try {
      const { fullEncryptedStr, liteEncryptedStr, metaObj } = await encryptDualPermissionPacks(
        dealState.catalog,
        fullKey,
        liteKey
      );
      dealState.syncHash = metaObj.fullHash;
      localStorage.setItem(DEAL_STORAGE_KEYS.SYNC_HASH, metaObj.fullHash);
      await saveCatalogToDevice(dealState.catalog).catch(() => {});

      window.webkit.messageHandlers.nativeCloudPublish.postMessage({
        fullEncryptedStr,
        liteEncryptedStr,
        metaStr: JSON.stringify(metaObj, null, 2),
        version: dealState.catalog.version
      });
    } catch (err) {
      dealState.isPublishing = false;
      renderUpdateModalBody();
      window.SwiftFXApp.showToast(`双包加密失败：${err.message}`);
    }
  }

  function switchPrimaryView(view) {
    let targetView = view;
    if (targetView === "vc" && dealState.catalog && !isFullAccess()) {
      targetView = "deal";
    }
    dealState.activeView = targetView;
    localStorage.setItem(DEAL_STORAGE_KEYS.ACTIVE_VIEW, targetView);
    dEls.tabFxBtn.classList.toggle("active", targetView === "fx");
    dEls.tabDealBtn.classList.toggle("active", targetView === "deal");
    if (dEls.tabVcBtn) {
      dEls.tabVcBtn.classList.toggle("active", targetView === "vc");
    }
    dEls.fxSubToolbar.classList.toggle("view-hidden", targetView !== "fx");
    dEls.fxWorkspace.classList.toggle("view-hidden", targetView !== "fx");
    dEls.dealWorkspace.classList.toggle("view-hidden", targetView !== "deal");
    if (dEls.vcWorkspace) {
      dEls.vcWorkspace.classList.toggle("view-hidden", targetView !== "vc" || !isFullAccess());
    }

    if (targetView === "deal") {
      renderDealAll();
    }
    for (const fn of viewListeners) {
      try { fn(targetView); } catch (_) {}
    }
  }

  // Rendering Header, Stacked Country/Currency Modules, and Permission-Gated Fields
  function renderCatalogHeaderStatus() {
    if (!dEls.unlockBanner || !dEls.catalogStatusText) return;
    const role = getAccessRole();
    const hasCat = role !== "none";
    dEls.unlockBanner.classList.toggle("view-hidden", hasCat);

    // Strictly hide settlement cost input box AND Tab 3 Value Chain unless role === "full"!
    if (dEls.costFieldWrap) {
      dEls.costFieldWrap.classList.toggle("view-hidden", role !== "full");
    }
    if (dEls.tabVcBtn) {
      dEls.tabVcBtn.classList.toggle("view-hidden", role !== "full");
    }
    if (dEls.primaryNavSegment) {
      dEls.primaryNavSegment.classList.toggle("three-tabs", role === "full");
    }
    if (role !== "full") {
      if (dEls.vcWorkspace) {
        dEls.vcWorkspace.classList.add("view-hidden");
      }
      if (dealState.activeView === "vc") {
        switchPrimaryView("deal");
      }
    } else if (dealState.activeView === "vc" && dEls.vcWorkspace) {
      dEls.vcWorkspace.classList.remove("view-hidden");
    }
    notifyAccessChanged();

    if (dealState.isCloudSyncing) {
      dEls.catalogStatusText.textContent = "🔄 正在联网核验最新产品库与星级榜…";
    } else if (role === "full") {
      const st = dealState.catalog.stats;
      dEls.catalogStatusText.textContent = `🔑 全权限模式 · ${dealState.catalog.version}（${st.spuCount} 系列 / ${st.pricedSkuCount} 款SKU）`;
    } else if (role === "lite") {
      const st = dealState.catalog.stats;
      dEls.catalogStatusText.textContent = `🔒 谈单脱敏模式 · 已加载 ${st.spuCount} 系列 ROI 核算基准（成本与毛利已隐藏）`;
    } else {
      dEls.catalogStatusText.textContent = "未解锁产品库 · 请输管理密钥或一线谈单密钥激活";
    }

    if (dEls.openUpdateCenterBtn) {
      if (isMacNativeAdmin() && role === "full") {
        dEls.openUpdateCenterBtn.className = "sync-badge-btn cloud-admin";
        dEls.openUpdateCenterBtn.innerHTML = "☁️ 价格库与双密钥发布";
      } else {
        dEls.openUpdateCenterBtn.className = "sync-badge-btn";
        dEls.openUpdateCenterBtn.innerHTML = hasCat ? "🔄 权限与云同步" : "🔐 输入密钥激活";
      }
    }
  }

  function renderChannelSelectors() {
    const cInfo = getCurrentCountryInfo();
    const cat = dealState.catalog;
    const hasLocalStars = Boolean(cat && Array.isArray(cat.rankedCountries) && cat.rankedCountries.includes(cInfo.code));

    if (dEls.managerRoleHint) {
      dEls.managerRoleHint.innerHTML = hasLocalStars
        ? `👤 当前视角：<strong>${cInfo.flag} ${escapeHtml(cInfo.name)}业务负责人</strong>（已带出本国货币与行业投流基准，并点亮 <strong>★${escapeHtml(cInfo.name)}黄星榜</strong> + <strong>★国内红星榜</strong>）`
        : `👤 当前视角：<strong>${cInfo.flag} ${escapeHtml(cInfo.name)}业务负责人</strong>（已带出本国货币与行业投流基准，选品点亮 <strong>★国内红星爆款</strong> 供参考）`;
    }

    if (dEls.dealContinentSelect) {
      dEls.dealContinentSelect.innerHTML = GLOBAL_CONTINENTS.map(
        (ct) => `<option value="${ct.id}" ${ct.id === dealState.continentId ? "selected" : ""}>${ct.label}</option>`
      ).join("");
    }

    if (dEls.dealCountrySelect) {
      dEls.dealCountrySelect.innerHTML = buildGroupedCountryOptionsHtml(dealState.continentId, dealState.countryCode);
    }

    dEls.dealCurrencySelect.innerHTML = CURRENCY_CATALOG.filter((c) => c.code !== "CNY")
      .map(
        (c) =>
          `<option value="${c.code}" ${c.code === dealState.targetCurrency ? "selected" : ""}>${c.flag} ${c.code} · ${c.name}</option>`
      )
      .join("");

    const rates = window.SwiftFXApp.getEffectiveRates();
    const cnyToLocal = convertCurrency(1, "CNY", dealState.targetCurrency, rates);
    if (dEls.currencyLiveRatePill) {
      dEls.currencyLiveRatePill.textContent = `1 CNY = ${formatRateNumber(cnyToLocal)} ${dealState.targetCurrency}`;
    }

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

    if (!feeCurrs.includes(dealState.adBoostCurrency)) {
      dealState.adBoostCurrency = dealState.targetCurrency;
    }
    if (dEls.kolAdBoostCurrSelect) {
      dEls.kolAdBoostCurrSelect.innerHTML = feeCurrs
        .map((code) => {
          const m = CURRENCY_MAP[code];
          return `<option value="${code}" ${code === dealState.adBoostCurrency ? "selected" : ""}>${code}</option>`;
        })
        .join("");
    }
  }

  function syncFormInputsFromState() {
    dEls.spuTitleText.textContent = dealState.selectedTitle || "点击选择产品系列";
    dEls.spuSubText.textContent = dealState.selectedSub || "点此从 SPU 库中检索带入";
    if (dEls.selectedStarRow) {
      dEls.selectedStarRow.innerHTML = renderStarBadgesHtml(
        dealState.selectedCnTier,
        dealState.selectedCTiers,
        getCurrentCountryInfo()
      );
    }

    if (isFullAccess()) {
      if (document.activeElement !== dEls.costCnyInput) {
        dEls.costCnyInput.value = dealState.costCny;
      }
      const bound = findBoundCatalogItem(
        dealState.selectedSpuIdx,
        dealState.selectedPmId,
        dealState.selectedCode,
        dealState.selectedTitle
      );
      if (dEls.dealCostSourceSelect) {
        dEls.dealCostSourceSelect.innerHTML = buildCostSourceSelectHtml(
          bound,
          dealState.countryCode,
          dealState.costSourceMarket,
          dealState.costCny
        );
      }
      const badgeInfo = formatCostSourceBadgeInfo(
        bound,
        dealState.countryCode,
        dealState.costSourceMarket,
        dealState.costCny
      );
      if (dEls.dealCostSourceBadge) {
        dEls.dealCostSourceBadge.textContent = badgeInfo.text;
        dEls.dealCostSourceBadge.className = badgeInfo.cls;
      }
      if (dEls.dealResetAutoCostBtn) {
        dEls.dealResetAutoCostBtn.classList.toggle("view-hidden", !badgeInfo.showReset);
      }
    }
    if (document.activeElement !== dEls.priceLocalInput) {
      dEls.priceLocalInput.value = dealState.priceLocalExpr;
    }
    if (dEls.creatorCountInput && document.activeElement !== dEls.creatorCountInput) {
      dEls.creatorCountInput.value = dealState.creatorCount || "1";
    }
    if (dEls.totalSubsidyPctInput && document.activeElement !== dEls.totalSubsidyPctInput) {
      dEls.totalSubsidyPctInput.value = dealState.totalSubsidyPct || "0";
    }
    if (dEls.totalSubsidyAmtInput && document.activeElement !== dEls.totalSubsidyAmtInput && dealState.totalSubsidyAmtExpr !== "") {
      dEls.totalSubsidyAmtInput.value = dealState.totalSubsidyAmtExpr;
    }
    if (dEls.brandSubsidyShareInput && document.activeElement !== dEls.brandSubsidyShareInput) {
      dEls.brandSubsidyShareInput.value = dealState.brandSubsidySharePct !== undefined ? dealState.brandSubsidySharePct : "50";
    }
    if (document.activeElement !== dEls.flatFeeInput) {
      dEls.flatFeeInput.value = dealState.flatFeeExpr;
    }
    if (dEls.kolAdBoostPctInput && document.activeElement !== dEls.kolAdBoostPctInput) {
      dEls.kolAdBoostPctInput.value = dealState.kolAdBoostPct;
    }
    if (dEls.kolAdBoostAmtInput && document.activeElement !== dEls.kolAdBoostAmtInput && dealState.kolAdBoostAmtExpr !== "") {
      dEls.kolAdBoostAmtInput.value = dealState.kolAdBoostAmtExpr;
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
    const role = getAccessRole();
    const rates = window.SwiftFXApp.getEffectiveRates();
    const targetCode = dealState.targetCurrency;
    const targetMeta = CURRENCY_MAP[targetCode] || CURRENCY_MAP.VND;
    const cnyMeta = CURRENCY_MAP.CNY;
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

    const priceMag = formatChineseMagnitude(priceLocalVal, targetMeta.unitHint);
    dEls.priceLocalMag.textContent = priceMag
      ? `${priceMag}`
      : `实时换算`;

    // Scene UI sync (Single KOL / Live Session / Batch Short-Video Test)
    const sceneVal = dealState.dealScene || "single_kol";
    if (dEls.dealSceneBar) {
      dEls.dealSceneBar.querySelectorAll("[data-deal-scene]").forEach((btn) => {
        btn.classList.toggle("active", btn.getAttribute("data-deal-scene") === sceneVal);
      });
    }
    const rawCreatorCnt = Math.max(1, Math.round(evaluateExpression(dealState.creatorCount || "1").value || 1));
    const creatorCountVal = sceneVal === "single_kol" ? 1 : rawCreatorCnt;
    if (dEls.creatorCountRow) {
      dEls.creatorCountRow.classList.toggle("view-hidden", sceneVal === "single_kol");
    }
    if (dEls.creatorCountLabel) {
      dEls.creatorCountLabel.textContent =
        sceneVal === "live_session" ? "合作直播场次数" : "集中测品达人/视频数";
    }
    if (dEls.flatFeeLabel) {
      dEls.flatFeeLabel.textContent =
        sceneVal === "live_session"
          ? "单场固定坑位/专场费（默认本币 · 纯佣填 0）"
          : sceneVal === "batch_video"
          ? "单人固定坑位/制作费（×达人数 · 纯佣填 0）"
          : "达人固定坑位费（默认自动带出本国货币 · 纯佣填 0）";
    }
    if (dEls.sampleQtyLabel) {
      dEls.sampleQtyLabel.textContent =
        sceneVal === "live_session" ? "单场寄样(件)" : sceneVal === "batch_video" ? "单人寄样(件)" : "寄样(件)";
    }
    if (dEls.estOrdersLabel) {
      dEls.estOrdersLabel.textContent =
        sceneVal === "live_session" ? "整场总单量" : sceneVal === "batch_video" ? "整波总单量" : "预估单量";
    }

    // Bidirectional Sync for Platform Resource & Co-Funded Subsidy: Rate (%) <-> Per-Order Local Amount
    const subDec = targetMeta.decimals === 0 ? 0 : 2;
    let totalSubPctVal = 0;
    let totalSubAmtVal = 0;
    if (dealState.subsidyMode === "amount") {
      totalSubAmtVal = Math.min(priceLocalVal, Math.max(0, evaluateExpression(dealState.totalSubsidyAmtExpr).value));
      totalSubPctVal = priceLocalVal > 0 ? (totalSubAmtVal / priceLocalVal) * 100 : 0;
      dealState.totalSubsidyPct = totalSubPctVal > 0 ? String(Number(totalSubPctVal.toFixed(1))) : "0";
      if (dEls.totalSubsidyPctInput && document.activeElement !== dEls.totalSubsidyPctInput) {
        dEls.totalSubsidyPctInput.value = dealState.totalSubsidyPct;
      }
    } else {
      totalSubPctVal = Math.min(95, Math.max(0, evaluateExpression(dealState.totalSubsidyPct).value));
      totalSubAmtVal = priceLocalVal * (totalSubPctVal / 100);
      dealState.totalSubsidyAmtExpr = totalSubAmtVal > 0 ? String(Number(totalSubAmtVal.toFixed(subDec))) : "0";
      if (dEls.totalSubsidyAmtInput && document.activeElement !== dEls.totalSubsidyAmtInput) {
        dEls.totalSubsidyAmtInput.value = dealState.totalSubsidyAmtExpr;
      }
    }

    const brandSubShareVal = Math.min(
      100,
      Math.max(
        0,
        dealState.brandSubsidySharePct !== "" && dealState.brandSubsidySharePct !== undefined
          ? evaluateExpression(dealState.brandSubsidySharePct).value
          : 50
      )
    );
    const platSubShareVal = 100 - brandSubShareVal;
    if (dEls.platSubsidyShareBadge) {
      dEls.platSubsidyShareBadge.textContent =
        totalSubPctVal > 0.01
          ? `🎁 平台资源出资 ${platSubShareVal.toFixed(0)}%`
          : `🎁 平台出资 ${platSubShareVal.toFixed(0)}% (待设补贴)`;
    }
    if (dEls.priceLocalLabel) {
      dEls.priceLocalLabel.textContent =
        totalSubPctVal > 0.01 ? "活动前标价/原价(本币)" : "日常标价/到手价(本币)";
    }
    if (dEls.subsidyQuickBar) {
      dEls.subsidyQuickBar.querySelectorAll("[data-sub-q]").forEach((btn) => {
        const sq = btn.getAttribute("data-sub-q");
        const isNone = totalSubPctVal <= 0.01;
        const active =
          (sq === "none" && isNone) ||
          (!isNone && sq === "50_50" && Math.abs(brandSubShareVal - 50) < 0.5) ||
          (!isNone && sq === "plat_70" && Math.abs(brandSubShareVal - 30) < 0.5) ||
          (!isNone && sq === "brand_100" && Math.abs(brandSubShareVal - 100) < 0.5);
        btn.classList.toggle("active", active);
      });
    }

    // Locked / Unauthenticated state
    if (role === "none") {
      dEls.multipleHint.textContent = "请先解锁授权密钥";
      dEls.flatFeeConvertHint.textContent = "";
      if (dEls.kolAdBoostHint) dEls.kolAdBoostHint.textContent = "";
      if (dEls.subsidyLiveHint) dEls.subsidyLiveHint.textContent = "";
      dEls.verdictBanner.className = "verdict-banner pending";
      dEls.verdictTitle.textContent = "🔐 请先输入授权密钥激活测算";
      dEls.verdictAdvice.textContent = "在上方输入管理密钥（全权限）或一线谈单密钥（ROI脱敏权限），或直接点击飞书专属激活链接即可开启测算。";
      dEls.kpiGrid.innerHTML = "";
      dEls.dealBreakdown.innerHTML = "";
      dealState._lastResult = null;
      return;
    }

    const flatEval = evaluateExpression(dealState.flatFeeExpr);
    const flatFeeVal = flatEval.ok ? flatEval.value : 0;
    const platPctVal = evaluateExpression(dealState.platformFeePct).value;
    const retPctVal = Math.min(95, Math.max(0, evaluateExpression(dealState.returnCancelPct).value));
    const commPctVal = evaluateExpression(dealState.kolCommissionPct).value;
    const sampleQtyVal = evaluateExpression(dealState.sampleQty).value;
    const estOrdersVal = Math.max(0, evaluateExpression(dealState.estGrossOrders).value);

    // Realized pre-commission settled revenue per unit after Brand-Borne Subsidy
    const brandSubUnitLocalPreview = totalSubAmtVal * (brandSubShareVal / 100);
    const settledRevLocalPreview = Math.max(0, priceLocalVal - brandSubUnitLocalPreview);

    // Bidirectional Sync for KOL Ad-Boost: Rate (%) <-> Absolute Amount (on Settled Net GMV!)
    const estNetUnitsPreview = estOrdersVal * (1 - retPctVal / 100);
    const estNetGmvCnyPreview = cnyToLocal > 0 ? estNetUnitsPreview * (settledRevLocalPreview / cnyToLocal) : 0;
    const boostCurr = dealState.adBoostCurrency || targetCode;
    const boostMeta = CURRENCY_MAP[boostCurr] || targetMeta;
    const cnyToBoostCurr = convertCurrency(1, "CNY", boostCurr, rates);

    let adBoostPctVal = 0;
    let adBoostAmtVal = 0;

    if (dealState.adBoostMode === "amount") {
      adBoostAmtVal = Math.max(0, evaluateExpression(dealState.kolAdBoostAmtExpr).value);
      const boostCnyPreview = convertCurrency(adBoostAmtVal, boostCurr, "CNY", rates);
      adBoostPctVal = estNetGmvCnyPreview > 0 ? (boostCnyPreview / estNetGmvCnyPreview) * 100 : 0;
      dealState.kolAdBoostPct = adBoostPctVal > 0 ? String(Number(adBoostPctVal.toFixed(1))) : "0";
      if (dEls.kolAdBoostPctInput && document.activeElement !== dEls.kolAdBoostPctInput) {
        dEls.kolAdBoostPctInput.value = dealState.kolAdBoostPct;
      }
    } else {
      adBoostPctVal = Math.min(95, Math.max(0, evaluateExpression(dealState.kolAdBoostPct).value));
      adBoostAmtVal = estNetGmvCnyPreview * (adBoostPctVal / 100) * cnyToBoostCurr;
      const bDec = boostMeta.decimals === 0 ? 0 : 2;
      dealState.kolAdBoostAmtExpr = adBoostAmtVal > 0 ? String(Number(adBoostAmtVal.toFixed(bDec))) : "0";
      if (dEls.kolAdBoostAmtInput && document.activeElement !== dEls.kolAdBoostAmtInput) {
        dEls.kolAdBoostAmtInput.value = dealState.kolAdBoostAmtExpr;
      }
    }

    // Highlight active quick collaboration mode pill
    if (dEls.kolQuickModeBar) {
      dEls.kolQuickModeBar.querySelectorAll("[data-kol-qmode]").forEach((btn) => {
        const qm = btn.getAttribute("data-kol-qmode");
        const isPure = flatFeeVal <= 0 && adBoostPctVal <= 0.01 && adBoostAmtVal <= 0.01;
        const isCommBoost = flatFeeVal <= 0 && (adBoostPctVal > 0.01 || adBoostAmtVal > 0.01);
        const isFull = flatFeeVal > 0;
        const active = (qm === "pure_comm" && isPure) || (qm === "comm_boost" && isCommBoost) || (qm === "full" && isFull);
        btn.classList.toggle("active", active);
      });
    }

    // =========================================================================
    // BRANCH B: Key B — Option 2 Strict Desensitized Frontline BD Mode
    // =========================================================================
    if (role === "lite") {
      dEls.multipleHint.textContent = "随实时汇率自动互转";

      const liteRes = calculateKolDealLite(
        {
          dealScene: sceneVal,
          creatorCount: creatorCountVal,
          guardRefCny: dealState.selectedGuardRef,
          targetCurrency: targetCode,
          priceLocal: priceLocalVal,
          subsidyMode: dealState.subsidyMode,
          totalSubsidyPct: totalSubPctVal,
          totalSubsidyAmountLocal: totalSubAmtVal,
          brandSubsidySharePct: brandSubShareVal,
          platformFeePct: platPctVal,
          returnCancelPct: retPctVal,
          flatFeeAmount: flatFeeVal,
          flatFeeCurrency: dealState.flatFeeCurrency,
          kolCommissionPct: commPctVal,
          adBoostMode: dealState.adBoostMode,
          adBoostPct: adBoostPctVal,
          adBoostAmount: adBoostAmtVal,
          adBoostCurrency: boostCurr,
          sampleQty: sampleQtyVal,
          estGrossOrders: estOrdersVal
        },
        window.FXEngine,
        rates
      );

      if (!liteRes.ok) {
        dEls.verdictBanner.className = "verdict-banner loss_unit";
        dEls.verdictTitle.textContent = "⚠️ 暂缺产品核算基准";
        dEls.verdictAdvice.textContent = liteRes.message;
        dEls.kpiGrid.innerHTML = "";
        dEls.dealBreakdown.innerHTML = "";
        dealState._lastResult = null;
        return;
      }

      if (dEls.creatorBatchHint && sceneVal !== "single_kol") {
        const unitLabel = sceneVal === "live_session" ? "场直播" : "位达人";
        dEls.creatorBatchHint.textContent = `合计 ${liteRes.creatorCount} ${unitLabel} · 总寄样 ${liteRes.sampleQty} 件 · ${sceneVal === "live_session" ? "场均" : "人均"}目标 ${liteRes.perCreatorEstOrders.toFixed(1)} 单`;
      }

      if (dEls.subsidyLiveHint) {
        if (liteRes.totalSubsidyPct > 0.01) {
          dEls.subsidyLiveHint.textContent =
            `粉丝券后实付 ${targetMeta.symbol}${formatCurrencyAmount(liteRes.fanPaidLocal, targetMeta)} ｜ 平台补 ${targetMeta.symbol}${formatCurrencyAmount(liteRes.platSubsidyUnitLocal, targetMeta)} + 我方担 ${targetMeta.symbol}${formatCurrencyAmount(liteRes.brandSubsidyUnitLocal, targetMeta)}/单（整波我方承担补贴 ¥${formatCurrencyAmount(liteRes.totalBrandSubsidyCny, cnyMeta)}，占含补净收 ${liteRes.brandSubOfRevPct.toFixed(1)}%）`;
        } else {
          dEls.subsidyLiveHint.textContent = "当前无额外补贴（粉丝实付 = 日常标价）；直播券或平台活动资源可在上方填补贴与分摊";
        }
      }

      const flatLocMag = formatChineseMagnitude(liteRes.flatFeeLocal, targetMeta.unitHint);
      dEls.flatFeeConvertHint.textContent =
        flatFeeVal > 0
          ? `${liteRes.creatorCount > 1 ? `${liteRes.creatorCount}人/场合计 ` : ""}折合 ¥${formatCurrencyAmount(liteRes.flatFeeCny, cnyMeta)} / ${targetMeta.symbol}${formatCurrencyAmount(liteRes.flatFeeLocal, targetMeta)} ${targetCode}${flatLocMag ? ` [${flatLocMag}]` : ""}`
          : "0 坑位费（纯佣金合作）";

      if (dEls.kolAdBoostHint) {
        const boostLocMag = formatChineseMagnitude(liteRes.adBoostLocal, targetMeta.unitHint);
        dEls.kolAdBoostHint.textContent =
          liteRes.adBoostCny > 0
            ? `配套投流 ≈ ${targetMeta.symbol}${formatCurrencyAmount(liteRes.adBoostLocal, targetMeta)}${boostLocMag ? ` [${boostLocMag}]` : ""}（折 ¥${formatCurrencyAmount(liteRes.adBoostCny, cnyMeta)} · 占含补净收 ${liteRes.adBoostPct.toFixed(1)}%）`
            : "0 配套投流（纯达人自然流量测算）";
      }

      dEls.verdictBanner.className = `verdict-banner ${liteRes.verdict}`;
      dEls.verdictTitle.textContent = liteRes.verdictTitle;
      dEls.verdictAdvice.textContent = liteRes.verdictAdvice;

      const roasStr = liteRes.estBookRoas !== null ? `${liteRes.estBookRoas.toFixed(2)}x` : "纯自然/0费";
      const reqRoasStr = liteRes.requiredBookRoas !== null ? `≥ ${liteRes.requiredBookRoas.toFixed(1)}x` : "补贴/售价未达底线";
      const roasCls =
        liteRes.verdict === "healthy" ? "pos" : liteRes.verdict === "loss_unit" || liteRes.verdict === "loss_volume" ? "neg" : "";

      // Strictly Option 2: ONLY Estimated Book ROAS vs Required Target ROAS Line!
      dEls.kpiGrid.innerHTML = `
        <div class="kpi-box">
          <div class="kpi-label">预估含补净销 ROAS（含投流）</div>
          <div class="kpi-main ${roasCls}">${roasStr}</div>
          <div class="kpi-sub">含补净收 ÷ (坑位+佣金+配套投流)</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">公司要求达标 ROAS 线</div>
          <div class="kpi-main">${reqRoasStr}</div>
          <div class="kpi-sub">已计入我方共担补贴(${liteRes.brandSubsidySharePct.toFixed(0)}%)影响</div>
        </div>
      `;

      const netGmvLocMag = formatChineseMagnitude(liteRes.estNetGmvLocal, targetMeta.unitHint);
      const liteSubRows =
        liteRes.totalSubsidyPct > 0.01
          ? `<div class="bd-line"><span>粉丝券后实付净额 vs 平台资源补贴(+¥${liteRes.totalPlatSubsidyCny.toFixed(0)})</span><strong>实付 ¥${formatCurrencyAmount(liteRes.estFanPaidNetGmvCny, cnyMeta)}</strong></div>
             <div class="bd-line"><span>💸 我方承担补贴费用（占总补贴 ${liteRes.brandSubsidySharePct.toFixed(0)}% · 占含补净收 ${liteRes.brandSubOfRevPct.toFixed(1)}%）</span><strong style="color:var(--amber)">¥${formatCurrencyAmount(liteRes.totalBrandSubsidyCny, cnyMeta)}</strong></div>`
          : "";
      dEls.dealBreakdown.innerHTML = `
        <div class="bd-line"><span>预估下单 ${liteRes.estGrossOrders} 件${liteRes.creatorCount > 1 ? ` (${liteRes.creatorCount}人/场)` : ""} → 扣 ${liteRes.returnCancelPct}% 退取后净成交</span><strong>${liteRes.estNetUnits.toFixed(1)} 件</strong></div>
        <div class="bd-line"><span>商家扣退含补净营收（Settled Net Rev）</span><strong>¥${formatCurrencyAmount(liteRes.estNetGmvCny, cnyMeta)}（${targetMeta.symbol}${formatCurrencyAmount(liteRes.estNetGmvLocal, targetMeta)}${netGmvLocMag ? ` · ${netGmvLocMag}` : ""}）</strong></div>
        ${liteSubRows}
        <div class="bd-line"><span>达人+投流总费用（达人费 ¥${liteRes.kolOnlySpendCny.toFixed(0)} + 投流 ¥${liteRes.adBoostCny.toFixed(0)}）</span><strong>¥${formatCurrencyAmount(liteRes.directKolSpendCny, cnyMeta)}</strong></div>
      `;

      dealState._lastResult = liteRes;
      return;
    }

    // =========================================================================
    // BRANCH A: Key A — Full Management Mode (All Cost, Gross Margin & Profit)
    // =========================================================================
    const costEval = evaluateExpression(dealState.costCny);
    const costCnyVal = costEval.ok ? costEval.value : 0;

    if (costCnyVal > 0) {
      const costLoc = costCnyVal * cnyToLocal;
      const mag = formatChineseMagnitude(costLoc, targetMeta.unitHint);
      dEls.costLocalHint.textContent = `折合当地底价 ≈ ${targetMeta.symbol}${formatCurrencyAmount(costLoc, targetMeta)} ${targetCode}${mag ? ` (${mag})` : ""}`;
    } else {
      dEls.costLocalHint.textContent = "⚠️ 请输入 >0 的人民币结算价";
    }

    const result = calculateKolDeal(
      {
        dealScene: sceneVal,
        creatorCount: creatorCountVal,
        costCny: costCnyVal,
        targetCurrency: targetCode,
        priceLocal: priceLocalVal,
        subsidyMode: dealState.subsidyMode,
        totalSubsidyPct: totalSubPctVal,
        totalSubsidyAmountLocal: totalSubAmtVal,
        brandSubsidySharePct: brandSubShareVal,
        platformFeePct: platPctVal,
        returnCancelPct: retPctVal,
        flatFeeAmount: flatFeeVal,
        flatFeeCurrency: dealState.flatFeeCurrency,
        kolCommissionPct: commPctVal,
        adBoostMode: dealState.adBoostMode,
        adBoostPct: adBoostPctVal,
        adBoostAmount: adBoostAmtVal,
        adBoostCurrency: boostCurr,
        sampleQty: sampleQtyVal,
        estGrossOrders: estOrdersVal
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
      dealState._lastResult = null;
      return;
    }

    dEls.multipleHint.textContent =
      result.pricingMultiple > 0
        ? result.totalSubsidyPct > 0.01
          ? `标价 ${result.origPricingMultiple.toFixed(2)}x → 扣我方补后 ${result.pricingMultiple.toFixed(2)}x 结算价`
          : `定价倍率：${result.pricingMultiple.toFixed(2)}x 结算价`
        : "请输入售价";

    if (dEls.creatorBatchHint && sceneVal !== "single_kol") {
      const unitLabel = sceneVal === "live_session" ? "场直播" : "位测品达人";
      dEls.creatorBatchHint.textContent = `合计 ${result.creatorCount} ${unitLabel} · 总固定费 ¥${result.flatFeeCny.toFixed(0)} · 总寄样 ${result.sampleQty} 件(¥${result.sampleCostCny.toFixed(0)}) · ${sceneVal === "live_session" ? "场均" : "人均"}目标 ${result.perCreatorEstOrders.toFixed(1)} 单`;
    }

    if (dEls.subsidyLiveHint) {
      if (result.totalSubsidyPct > 0.01) {
        const maxCeilTxt =
          result.maxBrandSubsidySharePct === null
            ? ""
            : result.maxBrandSubsidySharePct >= 100
            ? " · 保本可担 100%"
            : result.maxBrandSubsidySharePct >= 0
            ? ` · 保本我方最多担 ≤ ${result.maxBrandSubsidySharePct.toFixed(1)}%`
            : " · ⚠️ 平台全补100%仍亏";
        dEls.subsidyLiveHint.textContent =
          `粉丝实付 ${targetMeta.symbol}${formatCurrencyAmount(result.fanPaidLocal, targetMeta)} (¥${result.fanPaidCny.toFixed(2)}) ｜ 平台补 ${targetMeta.symbol}${formatCurrencyAmount(result.platSubsidyUnitLocal, targetMeta)} + 我方担 ${targetMeta.symbol}${formatCurrencyAmount(result.brandSubsidyUnitLocal, targetMeta)}/单（整波我方承担 ¥${formatCurrencyAmount(result.totalBrandSubsidyCny, cnyMeta)}，占含补净收 ${result.brandSubOfRevPct.toFixed(1)}%${maxCeilTxt}）`;
      } else {
        dEls.subsidyLiveHint.textContent = "当前无额外补贴（粉丝实付 = 日常标价）；直播闪购券或平台资源共担可在上方输入";
      }
    }

    const flatLocMag = formatChineseMagnitude(result.flatFeeLocal, targetMeta.unitHint);
    dEls.flatFeeConvertHint.textContent =
      flatFeeVal > 0
        ? `${result.creatorCount > 1 ? `${result.creatorCount}人/场合计 ` : ""}折合 ¥${formatCurrencyAmount(result.flatFeeCny, cnyMeta)} / $${result.flatFeeUsd.toFixed(1)} / ${targetMeta.symbol}${formatCurrencyAmount(result.flatFeeLocal, targetMeta)} ${targetCode}${flatLocMag ? ` [${flatLocMag}]` : ""}`
        : "0 坑位费（纯佣金带货模式）";

    if (dEls.kolAdBoostHint) {
      const boostLocMag = formatChineseMagnitude(result.adBoostLocal, targetMeta.unitHint);
      dEls.kolAdBoostHint.textContent =
        result.adBoostCny > 0
          ? `配套投流 ≈ ${targetMeta.symbol}${formatCurrencyAmount(result.adBoostLocal, targetMeta)}${boostLocMag ? ` [${boostLocMag}]` : ""}（折 ¥${formatCurrencyAmount(result.adBoostCny, cnyMeta)} · 占含补净收 ${result.adBoostPct.toFixed(1)}%）`
          : "0 配套投流（纯达人自然流量测算）";
    }

    dEls.verdictBanner.className = `verdict-banner ${result.verdict}`;
    dEls.verdictTitle.textContent = result.verdictTitle;
    dEls.verdictAdvice.textContent = result.verdictAdvice;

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
      ? "单件边际亏损，需提价或降补贴/佣金"
      : `扣退净成交 ≥ ${result.breakEvenNetUnits} 件${result.creatorCount > 1 ? ` (场/人均 ≥ ${(result.breakEvenGrossUnits / result.creatorCount).toFixed(1)} 单)` : ""} · 保本净销 ¥${formatCurrencyAmount(result.breakEvenNetGmvCny, cnyMeta)}`;

    const roasText = result.estBookRoas !== null ? `${result.estBookRoas.toFixed(2)}x` : "纯自然/0费";
    const beRoasSub =
      result.breakEvenBookRoas !== null && result.breakEvenBookRoas > 0
        ? `保本净销 ROAS 须 ≥ ${result.breakEvenBookRoas.toFixed(2)}x`
        : "无固定坑位费门槛";

    const unitCls = result.unitMarginCny > 0 ? "pos" : "neg";
    const subProfitSub =
      result.totalBrandSubsidyCny > 0
        ? `<br>已扣我方补贴 ¥${result.totalBrandSubsidyCny.toFixed(0)} (净利影响 -¥${result.netProfitErodedByBrandSubCny.toFixed(0)})`
        : "";

    dEls.kpiGrid.innerHTML = `
      <div class="kpi-box">
        <div class="kpi-label">预计净赚/净亏（扣补贴与全成本）</div>
        <div class="kpi-main ${profitCls}">${profitSign}¥${formatCurrencyAmount(result.estNetProfitCny, cnyMeta)}</div>
        <div class="kpi-sub">${targetMeta.symbol}${profitLocStr}${profitLocMag ? ` (${profitLocMag})` : ""}<br>含补净利率 ${result.estNetProfitMarginPct.toFixed(1)}%${subProfitSub}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">保本底线销量（含${result.returnCancelPct}%退取缓冲）</div>
        <div class="kpi-main">${beText}</div>
        <div class="kpi-sub">${beSub}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">预估综合净销 ROAS（含补净销÷达人投流）</div>
        <div class="kpi-main">${roasText}</div>
        <div class="kpi-sub">${beRoasSub}${result.totalBrandSubsidyCny > 0 && result.estAllInRoas !== null ? `<br>含我方补贴全口径费效: ${result.estAllInRoas.toFixed(2)}x` : `<br>综合净利回报率: ${result.estProfitRoiPct !== null ? result.estProfitRoiPct.toFixed(1) + "%" : "不适用"}`}</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">单件边际毛利（扣我方补贴后）</div>
        <div class="kpi-main ${unitCls}">¥${result.unitMarginCny.toFixed(2)}</div>
        <div class="kpi-sub">${targetMeta.symbol}${formatCurrencyAmount(result.unitMarginLocal, targetMeta)} (${result.unitMarginPct.toFixed(1)}%)<br>该量总坑位上限: ${targetMeta.symbol}${formatCurrencyAmount(result.maxFlatFeeLocal, targetMeta)} (¥${result.maxFlatFeeCny.toFixed(0)})</div>
      </div>
    `;

    const netGmvLocMag = formatChineseMagnitude(result.estNetGmvLocal, targetMeta.unitHint);
    const fullSubRows =
      result.totalSubsidyPct > 0.01
        ? `<div class="bd-line"><span>🎁 平台资源补贴出资（占总补贴 ${result.platSubsidySharePct.toFixed(0)}% · 粉丝实付净额 ¥${formatCurrencyAmount(result.estFanPaidNetGmvCny, cnyMeta)}）</span><strong style="color:var(--green)">+¥${formatCurrencyAmount(result.totalPlatSubsidyCny, cnyMeta)}</strong></div>
           <div class="bd-line"><span>💸 我方承担补贴成本（占总补贴 ${result.brandSubsidySharePct.toFixed(0)}% · 占含补净收 ${result.brandSubOfRevPct.toFixed(1)}%）</span><strong style="color:var(--amber)">¥${formatCurrencyAmount(result.totalBrandSubsidyCny, cnyMeta)}</strong></div>`
        : "";
    dEls.dealBreakdown.innerHTML = `
      <div class="bd-line"><span>预估下单 ${result.estGrossOrders} 件${result.creatorCount > 1 ? ` (${result.creatorCount}人/场)` : ""} → 扣 ${result.returnCancelPct}% 退取后净成交</span><strong>${result.estNetUnits.toFixed(1)} 件</strong></div>
      <div class="bd-line"><span>商家扣退含补净营收（Settled Net Rev）</span><strong>¥${formatCurrencyAmount(result.estNetGmvCny, cnyMeta)}（${targetMeta.symbol}${formatCurrencyAmount(result.estNetGmvLocal, targetMeta)}${netGmvLocMag ? ` · ${netGmvLocMag}` : ""}）</strong></div>
      ${fullSubRows}
      <div class="bd-line"><span>达人+投流总投入（总坑位 ¥${result.flatFeeCny.toFixed(0)} + 佣金 ¥${(result.estNetUnits * result.kolCommUnitCny).toFixed(0)} + 投流 ¥${result.adBoostCny.toFixed(0)} + 寄样${result.sampleQty}件 ¥${result.sampleCostCny.toFixed(0)}）</span><strong>¥${formatCurrencyAmount(result.totalKolSpendCny, cnyMeta)}</strong></div>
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

  // Permission-Aware Feishu Deal Summary Card Copy
  function copyDealSummaryCard() {
    const r = dealState._lastResult;
    if (!r || !r.ok) {
      window.SwiftFXApp.showToast("请先解锁产品库并填写售价后再复制");
      return;
    }
    const tm = CURRENCY_MAP[r.targetCurrency] || CURRENCY_MAP.VND;
    const cm = CURRENCY_MAP.CNY;
    const cInfo = getCurrentCountryInfo();
    const locTier = (dealState.selectedCTiers && dealState.selectedCTiers[cInfo.code]) || 0;
    const starTags = [];
    if (locTier > 0) starTags.push(`${cInfo.name}热销${locTier === 3 ? "TOP5" : locTier === 2 ? "TOP10" : "TOP15"}`);
    if (dealState.selectedCnTier > 0) starTags.push(`国内热销${dealState.selectedCnTier === 3 ? "TOP5" : dealState.selectedCnTier === 2 ? "TOP10" : "TOP15"}`);
    const starSuffix = starTags.length ? ` [${starTags.join(" · ")}]` : "";
    const sceneLabel =
      r.dealScene === "live_session"
        ? `达人直播场次（${r.creatorCount} 场）`
        : r.dealScene === "batch_video"
        ? `批量短视频集中测品（${r.creatorCount} 人/条）`
        : "单达人谈单";
    const subLine =
      r.totalSubsidyPct > 0.01
        ? `• 平台补贴共担：总补贴 ${r.totalSubsidyPct.toFixed(1)}%（粉丝实付 ${tm.symbol}${formatCurrencyAmount(r.fanPaidLocal, tm)}）｜ 平台出资 ${r.platSubsidySharePct.toFixed(0)}%（+¥${r.totalPlatSubsidyCny.toFixed(0)}）+ 我方承担 ${r.brandSubsidySharePct.toFixed(0)}%（¥${r.totalBrandSubsidyCny.toFixed(0)}，占含补净收 ${r.brandSubOfRevPct.toFixed(1)}%）`
        : null;

    // Option 2 Strict Desensitized Copy Card (Zero settlement cost, zero profit/margin, zero break-even volume!)
    if (r.mode === "lite") {
      const liteLines = [
        `【KOL/直播/测品 ROI 达标测算卡 · ${sceneLabel}】`,
        `• 产品：${dealState.selectedTitle}${starSuffix}`,
        `• 站点/汇率：${cInfo.flag} ${cInfo.name}（1 CNY = ${formatRateNumber(r.cnyToLocal)} ${r.targetCurrency} · 平台费率 ${r.platformFeePct}% · 退取率 ${r.returnCancelPct}%）`,
        `• 日常标价：${tm.symbol}${formatCurrencyAmount(r.origPriceLocal, tm)} ${r.targetCurrency}（折 ¥${r.origPriceCny.toFixed(2)}）`,
        ...(subLine ? [subLine] : []),
        `• 达人条件：总坑位费 ${r.flatFeeAmount} ${r.flatFeeCurrency} + 佣金 ${r.kolCommissionPct}% + 配套投流 ${r.adBoostPct.toFixed(1)}%（${tm.symbol}${formatCurrencyAmount(r.adBoostLocal, tm)}）+ 总寄样 ${r.sampleQty} 件（预估下单 ${r.estGrossOrders} 件）`,
        `------------------------`,
        `• 预估含补净成交额：¥${formatCurrencyAmount(r.estNetGmvCny, cm)}（${tm.symbol}${formatCurrencyAmount(r.estNetGmvLocal, tm)}）`,
        `• 预估综合净销 ROAS：${r.estBookRoas !== null ? r.estBookRoas.toFixed(2) + "x" : "纯自然/0费"}（公司要求达标线：${r.requiredBookRoas !== null ? "≥ " + r.requiredBookRoas.toFixed(1) + "x" : "未达底线"}）`,
        `• 系统判定：${r.verdictTitle}`
      ];
      window.SwiftFXApp.copyText(liteLines.join("\n"), "已复制谈单 ROI 测算卡（脱敏合规版）");
      return;
    }

    // Full Management Copy Card
    const sign = r.estNetProfitCny >= 0 ? "+" : "";
    const boundForCopy = findBoundCatalogItem(
      dealState.selectedSpuIdx,
      dealState.selectedPmId,
      dealState.selectedCode,
      dealState.selectedTitle
    );
    const resForCopy =
      boundForCopy && dealState.costSourceMarket !== "custom"
        ? resolveProductCountryPrice(boundForCopy.item, cInfo.code, dealState.costSourceMarket)
        : null;
    const costSrcNote = resForCopy
      ? ` [${resForCopy.matchedMarketName}·${resForCopy.model}]`
      : dealState.costSourceMarket === "custom"
      ? " [手填/指定SKU]"
      : "";
    const fullLines = [
      `【KOL/直播/测品毛利与补贴共担测算卡 · ${sceneLabel}】`,
      `• 产品：${dealState.selectedTitle}${starSuffix}（结算价 ¥${r.costCny.toFixed(2)}${costSrcNote} ≈ ${tm.symbol}${formatCurrencyAmount(r.costLocal, tm)}）`,
      `• 站点/汇率：${cInfo.flag} ${cInfo.name}（1 CNY = ${formatRateNumber(r.cnyToLocal)} ${r.targetCurrency} · 平台扣点 ${r.platformFeePct}% · 退取率 ${r.returnCancelPct}%）`,
      `• 日常标价：${tm.symbol}${formatCurrencyAmount(r.origPriceLocal, tm)} ${r.targetCurrency}（折 ¥${r.origPriceCny.toFixed(2)} · 含补实收倍率 ${r.pricingMultiple.toFixed(2)}x）`,
      ...(subLine ? [subLine] : []),
      `• 达人及投流条件：总坑位费 ${r.flatFeeAmount} ${r.flatFeeCurrency}（折 ¥${r.flatFeeCny.toFixed(0)}）+ 佣金 ${r.kolCommissionPct}% + 配套投流 ${r.adBoostPct.toFixed(1)}%（${tm.symbol}${formatCurrencyAmount(r.adBoostLocal, tm)} / ¥${r.adBoostCny.toFixed(0)}）+ 总寄样 ${r.sampleQty} 件`,
      `------------------------`,
      `• 单件边际毛利（扣我方补贴后）：¥${r.unitMarginCny.toFixed(2)}（${r.unitMarginPct.toFixed(1)}%）`,
      `• 保本底线：须下单 ≥ ${r.breakEvenGrossUnits} 件（净成交 ${r.breakEvenNetUnits} 件 · 保本净销 ROAS ${r.breakEvenBookRoas !== null ? r.breakEvenBookRoas.toFixed(2) + "x" : "首单即赚"}）`,
      `• 预估 ${r.estGrossOrders} 单结果：含补净营收 ¥${formatCurrencyAmount(r.estNetGmvCny, cm)} ｜ 综合净销 ROAS ${r.estBookRoas !== null ? r.estBookRoas.toFixed(2) + "x" : "--"}`,
      `• 预计扣补贴与全成本净利：${sign}¥${formatCurrencyAmount(r.estNetProfitCny, cm)}（净利率 ${r.estNetProfitMarginPct.toFixed(1)}% · 总坑位上限 ${tm.symbol}${formatCurrencyAmount(r.maxFlatFeeLocal, tm)} / ¥${r.maxFlatFeeCny.toFixed(0)}）`,
      `• 判定：${r.verdictTitle}`
    ];
    window.SwiftFXApp.copyText(fullLines.join("\n"), "已复制完整谈单毛利与补贴测算卡");
  }

  // =========================================================================
  // SPU / SKU Picker Modal (Red CN Stars × Yellow Local Country Stars + Role Gated)
  // =========================================================================

  function openSpuPicker(externalCtx) {
    if (!dealState.catalog) {
      openUpdateCenter("cloud");
      window.SwiftFXApp.showToast("请先输入授权密钥激活产品库");
      return;
    }
    dealState._externalPickerCtx =
      externalCtx && typeof externalCtx.onPick === "function" ? externalCtx : null;
    dealState.pickerQuery = "";
    const initMkt = externalCtx
      ? externalCtx.costSourceMarket || "auto"
      : dealState.costSourceMarket || "auto";
    dealState.pickerPriceMarket = initMkt === "custom" || initMkt === "PM_BENCH" ? "auto" : initMkt;
    dealState.expandedSpuIdx = null;
    dEls.spuSearchInput.value = "";
    renderSpuPicker();
    dEls.spuModal.classList.remove("hidden");
    dEls.spuListContainer.scrollTop = 0;

    const isCoarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    if (!isCoarse && window.innerWidth >= 840) {
      setTimeout(() => dEls.spuSearchInput.focus(), 60);
    }
  }

  function renderSpuRightPriceBlock(fullAllowed, minP, maxP, repLoc, tMeta, priceInfo) {
    if (!fullAllowed) {
      return `<div style="font-size:0.71rem;font-weight:700;color:var(--accent);background:var(--accent-soft);padding:3px 7px;border-radius:6px;white-space:nowrap">点选测算 ROI</div>`;
    }
    if (priceInfo && priceInfo.price > 0) {
      const mktBadge = `${priceInfo.matchedMarketFlag}${escapeHtml(priceInfo.matchedMarketName)} · ${escapeHtml(priceInfo.model)}`;
      const rangeSub =
        priceInfo.min !== priceInfo.max
          ? `<div style="font-size:0.65rem;color:var(--text-muted)">区间 ¥${priceInfo.min.toFixed(2)}~${priceInfo.max.toFixed(2)}</div>`
          : "";
      return `
        <div class="spu-price-tag">¥${priceInfo.price.toFixed(2)}</div>
        <div style="font-size:0.66rem;font-weight:700;color:${priceInfo.isExactCountry ? "var(--accent)" : "var(--text-secondary)"}">${mktBadge}</div>
        ${repLoc > 0 ? `<div style="font-size:0.66rem;color:var(--text-muted)">≈ ${tMeta.symbol}${formatCurrencyAmount(repLoc, tMeta)}</div>` : ""}
        ${rangeSub}
      `;
    }
    const rangeStr =
      minP !== null && minP !== undefined
        ? minP === maxP
          ? `¥${Number(minP).toFixed(2)}`
          : `¥${Number(minP).toFixed(2)} ~ ¥${Number(maxP).toFixed(2)}`
        : "待补结算价";
    return `
      <div class="spu-price-tag">${rangeStr}</div>
      ${repLoc > 0 ? `<div style="font-size:0.68rem;color:var(--text-muted)">≈ ${tMeta.symbol}${formatCurrencyAmount(repLoc, tMeta)}</div>` : ""}
    `;
  }

  function renderSpuPicker() {
    const cat = dealState.catalog;
    if (!cat) return;

    const fullAllowed = isFullAccess();
    const extCtx = dealState._externalPickerCtx;
    const cInfo = extCtx
      ? {
          code: extCtx.countryCode || "VN",
          name: extCtx.countryName || "当地",
          flag: extCtx.countryFlag || "🌍"
        }
      : getCurrentCountryInfo();
    const hasLocalRanking = Array.isArray(cat.rankedCountries) && cat.rankedCountries.includes(cInfo.code);

    if (dEls.spuPriceMarketBar && dEls.spuPriceMarketSelect) {
      dEls.spuPriceMarketBar.classList.toggle("view-hidden", !fullAllowed);
      if (fullAllowed) {
        dEls.spuPriceMarketSelect.innerHTML = buildPickerMarketSelectHtml(cInfo.code, dealState.pickerPriceMarket);
      }
    }

    // Legend bar
    if (dEls.spuStarLegend) {
      dEls.spuStarLegend.innerHTML = hasLocalRanking
        ? `<span>👤 <strong>${cInfo.flag} ${escapeHtml(cInfo.name)}选品视角</strong></span>
           <span style="display:flex;gap:6px;flex-wrap:wrap">
             <span class="badge-star-local">★ ${escapeHtml(cInfo.name)}热销</span>
             <span class="badge-star-cn">★ 国内热销</span>
             <span>(★★★前5 / ★★前10 / ★前15)</span>
           </span>`
        : `<span>👤 <strong>${cInfo.flag} ${escapeHtml(cInfo.name)}选品视角</strong></span>
           <span><span class="badge-star-cn">★ 国内热销(TOP5/10/15)</span> · 本国榜待导入</span>`;
    }

    const hotSpus = (cat.spuList || []).filter(
      (s) => (s.cnTier || 0) > 0 || (s.cTiers && (s.cTiers[cInfo.code] || 0) > 0)
    );

    const tabs = [
      { id: "hot", label: `🔥 热销星标款(${hotSpus.length})` },
      { id: "pm", label: `⭐ 主力基准(${(cat.pmSeries || []).length})` },
      { id: "all", label: `全部SPU(${(cat.spuList || []).length})` },
      { id: "手机壳", label: "手机壳" },
      { id: "保护膜", label: "保护膜" },
      { id: "风扇与穿戴", label: "风扇穿戴" },
      { id: "充电与车载", label: "充电车载" }
    ];

    dEls.spuCatBar.innerHTML = tabs
      .map(
        (t) =>
          `<button class="ch-chip ${dealState.pickerCat === t.id ? "active" : ""}" data-spu-cat="${t.id}" type="button">${t.label}</button>`
      )
      .join("");

    const q = (dealState.pickerQuery || "").trim().toLowerCase();
    const rates = window.SwiftFXApp.getEffectiveRates();
    const tCode = (extCtx && extCtx.targetCurrency) || dealState.targetCurrency;
    const tMeta = CURRENCY_MAP[tCode] || CURRENCY_MAP.VND;
    const cnyToLoc = convertCurrency(1, "CNY", tCode, rates);

    // 1. Search Mode
    if (q) {
      const terms = q.split(/\s+/).filter(Boolean);
      const matchFn = (txt) => terms.every((t) => txt.includes(t));
      let html = "";
      let shown = 0;

      for (const pm of cat.pmSeries || []) {
        const hay = `${pm.name} ${pm.spec} ${pm.cat}`.toLowerCase();
        if (matchFn(hay)) {
          const starsHtml = renderStarBadgesHtml(pm.cnTier, pm.cTiers, cInfo);
          const loc = fullAllowed && pm.price ? pm.price * cnyToLoc : 0;
          html += `
            <div class="spu-item-card" data-pick-pm="${pm.id}">
              <div class="spu-item-head">
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:0.85rem">${escapeHtml(pm.name)}</div>
                  ${starsHtml ? `<div class="star-badges-row">${starsHtml}</div>` : ""}
                  <div style="font-size:0.71rem;color:var(--text-muted);margin-top:2px">${escapeHtml(pm.cat || "")}${fullAllowed && pm.spec ? " · " + escapeHtml(pm.spec) : ""}</div>
                </div>
                <div style="text-align:right;flex-shrink:0">
                  ${renderSpuRightPriceBlock(fullAllowed, pm.price, pm.price, loc, tMeta)}
                </div>
              </div>
            </div>
          `;
          shown++;
        }
      }

      const spuArr = cat.spuList || [];
      const activeSearchMkt = dealState.pickerPriceMarket === "auto" ? cInfo.code : dealState.pickerPriceMarket;
      const matchedSkus = [];
      for (let i = 0; i < (cat.skus || []).length; i++) {
        const row = cat.skus[i];
        const [sku, name, sIdx, valOrGuard, k3Mkt, opMktsStr, isPmFlag, modelLbl] = row;
        const parentSpu = spuArr[sIdx] || {};
        const serName = parentSpu.name || "";
        const hay = `${sku} ${name} ${serName} ${k3Mkt || ""} ${modelLbl || ""}`.toLowerCase();
        if (!matchFn(hay)) continue;
        const opList = opMktsStr ? String(opMktsStr).split(",") : [];
        const isTargetMkt = activeSearchMkt !== "ALL" && (k3Mkt === activeSearchMkt || opList.includes(activeSearchMkt));
        matchedSkus.push({ row, parentSpu, serName, isTargetMkt, isPm: Boolean(isPmFlag) });
        if (matchedSkus.length >= 260) break;
      }
      matchedSkus.sort((a, b) => (Number(b.isTargetMkt) - Number(a.isTargetMkt)) || (Number(b.isPm) - Number(a.isPm)));

      for (let i = 0; i < matchedSkus.length && shown < 70; i++) {
        const { row, parentSpu, serName } = matchedSkus[i];
        const [sku, name, sIdx, valOrGuard, k3Mkt, opMktsStr, isPmFlag, modelLbl] = row;
        const starsHtml = renderStarBadgesHtml(parentSpu.cnTier, parentSpu.cTiers, cInfo);
        const mMeta = fullAllowed && k3Mkt ? getPriceMarketMeta(k3Mkt) : null;
        const mktTagHtml = fullAllowed && mMeta
          ? `<span class="sku-mkt-tag">${mMeta.flag}${escapeHtml(mMeta.name)}</span>${isPmFlag ? `<span class="sku-mkt-tag pm-gold">${escapeHtml(modelLbl || "Pro Max")}</span>` : ""}`
          : "";
        const rightHtml = fullAllowed
          ? valOrGuard > 0
            ? `<div class="spu-price-tag">¥${Number(valOrGuard).toFixed(2)}</div>
               <div style="font-size:0.68rem;color:var(--text-muted)">${tMeta.symbol}${formatCurrencyAmount(valOrGuard * cnyToLoc, tMeta)}</div>`
            : `<div style="color:var(--amber);font-weight:700;font-size:0.74rem">待补结算价</div>`
          : `<div style="font-size:0.71rem;font-weight:700;color:var(--accent);background:var(--accent-soft);padding:3px 7px;border-radius:6px">选择</div>`;

        html += `
          <div class="spu-item-card" data-pick-sku="${escapeHtml(sku)}" data-pick-name="${escapeHtml(name)}" data-pick-ser="${escapeHtml(serName)}" data-pick-val="${valOrGuard > 0 ? valOrGuard : ""}" data-pick-spu-idx="${sIdx}">
            <div class="spu-item-head">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:0.82rem;word-break:break-word;line-height:1.36">${mktTagHtml}${escapeHtml(name)}</div>
                ${starsHtml ? `<div class="star-badges-row">${starsHtml}</div>` : ""}
                <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px">SKU: ${escapeHtml(sku)}</div>
              </div>
              <div style="text-align:right;flex-shrink:0">${rightHtml}</div>
            </div>
          </div>
        `;
        shown++;
      }

      dEls.spuListContainer.innerHTML =
        html || `<div style="text-align:center;padding:30px;color:var(--text-muted)">未找到匹配的 SPU 或 SKU</div>`;
      return;
    }

    // 2. Flagship Benchmark Series Tab
    if (dealState.pickerCat === "pm" && (cat.pmSeries || []).length > 0) {
      dEls.spuListContainer.innerHTML = cat.pmSeries
        .map((pm) => {
          const starsHtml = renderStarBadgesHtml(pm.cnTier, pm.cTiers, cInfo);
          const pmPriceInfo = fullAllowed ? resolveProductCountryPrice(pm, cInfo.code, dealState.pickerPriceMarket) : null;
          const effPrice = pmPriceInfo ? pmPriceInfo.price : pm.price;
          const loc = fullAllowed && effPrice ? effPrice * cnyToLoc : 0;
          return `
            <div class="spu-item-card" data-pick-pm="${pm.id}">
              <div class="spu-item-head">
                <div style="min-width:0;flex:1">
                  <div style="font-weight:700;font-size:0.86rem;line-height:1.35">${escapeHtml(pm.name)}</div>
                  ${starsHtml ? `<div class="star-badges-row">${starsHtml}</div>` : ""}
                  <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px">${escapeHtml(pm.cat || "")}${fullAllowed && pm.spec ? " · 立项基准: " + escapeHtml(pm.spec) : ""}</div>
                </div>
                <div style="text-align:right;flex-shrink:0">
                  ${renderSpuRightPriceBlock(fullAllowed, effPrice, effPrice, loc, tMeta, pmPriceInfo)}
                </div>
              </div>
            </div>
          `;
        })
        .join("");
      return;
    }

    // 3. Browse SPU Series (Hot Starred Tab / All Tab / Category Tab — Dynamically Sorted for Current Country!)
    let filteredSpus = (cat.spuList || []).filter((s) => {
      if (dealState.pickerCat === "hot") {
        return (s.cnTier || 0) > 0 || (s.cTiers && (s.cTiers[cInfo.code] || 0) > 0);
      }
      if (dealState.pickerCat === "all") return true;
      return s.cat === dealState.pickerCat;
    });

    // Dynamic sort for the selected country manager: Local Yellow Star desc -> Dual-Star bonus -> CN Red Star desc
    filteredSpus = filteredSpus.slice().sort((a, b) => {
      const locA = (a.cTiers && a.cTiers[cInfo.code]) || 0;
      const locB = (b.cTiers && b.cTiers[cInfo.code]) || 0;
      const cnA = a.cnTier || 0;
      const cnB = b.cnTier || 0;
      const scoreA = locA * 100 + cnA * 20 + (locA > 0 && cnA > 0 ? 15 : 0);
      const scoreB = locB * 100 + cnB * 20 + (locB > 0 && cnB > 0 ? 15 : 0);
      if (scoreB !== scoreA) return scoreB - scoreA;
      return a.idx - b.idx;
    });

    const visibleSpus = filteredSpus.slice(0, 120);
    dEls.spuListContainer.innerHTML = visibleSpus
      .map((spu) => {
        const isExp = dealState.expandedSpuIdx === spu.idx;
        const starsHtml = renderStarBadgesHtml(spu.cnTier, spu.cTiers, cInfo);
        const pInfo = fullAllowed ? resolveProductCountryPrice(spu, cInfo.code, dealState.pickerPriceMarket) : null;
        const effRepPrice = pInfo ? pInfo.price : spu.repPrice;
        const repLoc = fullAllowed && effRepPrice ? effRepPrice * cnyToLoc : 0;

        let subSkusHtml = "";
        if (isExp) {
          const targetMktCode = pInfo ? pInfo.matchedMarketCode : cInfo.code;
          const allChildSkus = (cat.skus || []).filter((r) => r[2] === spu.idx);
          const sortedChildren = allChildSkus.slice().sort((a, b) => {
            const aOps = a[5] ? String(a[5]).split(",") : [];
            const bOps = b[5] ? String(b[5]).split(",") : [];
            const aMatch = targetMktCode !== "ALL" && (a[4] === targetMktCode || aOps.includes(targetMktCode)) ? 1 : 0;
            const bMatch = targetMktCode !== "ALL" && (b[4] === targetMktCode || bOps.includes(targetMktCode)) ? 1 : 0;
            if (bMatch !== aMatch) return bMatch - aMatch;
            const aPm = a[6] ? 1 : 0;
            const bPm = b[6] ? 1 : 0;
            if (bPm !== aPm) return bPm - aPm;
            return 0;
          });
          const childSkus = sortedChildren.slice(0, 60);
          const repVal = fullAllowed ? (pInfo ? pInfo.price : (spu.medP || spu.repPrice || "")) : (spu.guardRef || "");
          const seriesBtnDesc = fullAllowed && pInfo
            ? `⚡ 直接选定该 SPU 系列（默认 ${pInfo.matchedMarketFlag}${escapeHtml(pInfo.matchedMarketName)} · ${escapeHtml(pInfo.model)}）`
            : "⚡ 直接选定该 SPU 系列测算";
          subSkusHtml = `
            <div class="sku-sublist">
              <button class="sku-row-btn" style="border-color:var(--accent);background:var(--accent-soft)" data-pick-spu-series="${spu.idx}" data-pick-val="${repVal}" type="button">
                <span class="sku-row-title"><strong>${seriesBtnDesc}</strong></span>
                <strong style="color:var(--accent);flex-shrink:0">${fullAllowed ? "¥" + Number(repVal || 0).toFixed(2) : "带入 →"}</strong>
              </button>
              ${childSkus
                .map((row) => {
                  const [sku, name, _, valOrGuard, k3Mkt, opMktsStr, isPmFlag, modelLbl] = row;
                  const opList = opMktsStr ? String(opMktsStr).split(",") : [];
                  const isLocHit = targetMktCode !== "ALL" && (k3Mkt === targetMktCode || opList.includes(targetMktCode));
                  const mMeta = fullAllowed && k3Mkt ? getPriceMarketMeta(k3Mkt) : null;
                  const tagHtml = fullAllowed && mMeta
                    ? `<span class="sku-mkt-tag">${isLocHit && targetMktCode !== k3Mkt ? getPriceMarketMeta(targetMktCode).flag + escapeHtml(getPriceMarketMeta(targetMktCode).name) + "在用" : mMeta.flag + escapeHtml(mMeta.name)}</span>${isPmFlag ? `<span class="sku-mkt-tag pm-gold">${escapeHtml(modelLbl || "Pro Max")}</span>` : ""}`
                    : "";
                  const rightPrice = fullAllowed
                    ? valOrGuard > 0
                      ? `¥${Number(valOrGuard).toFixed(2)}`
                      : "待补价"
                    : valOrGuard > 0
                    ? "选择"
                    : "缺基准";
                  return `
                    <button class="sku-row-btn" data-pick-sku="${escapeHtml(sku)}" data-pick-name="${escapeHtml(name)}" data-pick-ser="${escapeHtml(spu.name)}" data-pick-val="${valOrGuard > 0 ? valOrGuard : ""}" data-pick-spu-idx="${spu.idx}" type="button">
                      <span class="sku-row-title">${tagHtml}${escapeHtml(name)} <span style="color:var(--text-muted)">(${escapeHtml(sku)})</span></span>
                      <strong style="flex-shrink:0;color:${valOrGuard > 0 ? "var(--accent)" : "var(--amber)"}">${rightPrice}</strong>
                    </button>
                  `;
                })
                .join("")}
            </div>
          `;
        }

        const mktCount = spu.cPrices ? Object.keys(spu.cPrices).length : 0;
        return `
          <div class="spu-item-card ${isExp ? "expanded" : ""}" data-spu-card="${spu.idx}">
            <div class="spu-item-head" data-toggle-spu="${spu.idx}">
              <div style="min-width:0;flex:1">
                <div style="font-weight:700;font-size:0.86rem;line-height:1.35;word-break:break-word">${escapeHtml(spu.name)}</div>
                ${starsHtml ? `<div class="star-badges-row">${starsHtml}</div>` : ""}
                <div style="font-size:0.71rem;color:var(--text-muted);margin-top:3px">${escapeHtml(spu.cat)} · ${spu.count} 款规格${fullAllowed && mktCount > 0 ? ` · 覆盖 ${mktCount} 国/区域` : ""} · ${isExp ? "▲ 收起" : "▼ 展开各国家/机型"}</div>
              </div>
              <div style="text-align:right;flex-shrink:0">
                ${renderSpuRightPriceBlock(fullAllowed, spu.minP, spu.maxP, repLoc, tMeta, pInfo)}
              </div>
            </div>
            ${subSkusHtml}
          </div>
        `;
      })
      .join("");
  }

  function applyPickedProduct(title, sub, code, valOrGuard, cnTier, cTiers, pickMeta) {
    if (document.activeElement && typeof document.activeElement.blur === "function") {
      document.activeElement.blur();
    }
    const meta = pickMeta || {};

    if (dealState._externalPickerCtx && typeof dealState._externalPickerCtx.onPick === "function") {
      const cb = dealState._externalPickerCtx.onPick;
      dealState._externalPickerCtx = null;
      dEls.spuModal.classList.add("hidden");
      const costStr =
        isFullAccess() && valOrGuard !== "" && valOrGuard !== null && Number(valOrGuard) > 0
          ? String(Number(valOrGuard))
          : "";
      cb({
        title,
        sub,
        code,
        costCny: costStr,
        cnTier: cnTier || 0,
        cTiers: cTiers || {},
        spuIdx: meta.spuIdx !== undefined ? meta.spuIdx : null,
        pmId: meta.pmId || null,
        costSourceMarket: meta.costSourceMarket || "auto"
      });
      return;
    }

    dealState.selectedTitle = title;
    dealState.selectedSub = sub;
    dealState.selectedCode = code;
    dealState.selectedSpuIdx = meta.spuIdx !== undefined ? meta.spuIdx : null;
    dealState.selectedPmId = meta.pmId || null;
    dealState.costSourceMarket = meta.costSourceMarket || "auto";
    dealState.selectedCnTier = cnTier || 0;
    dealState.selectedCTiers = cTiers || {};

    if (isFullAccess()) {
      dealState.costCny = valOrGuard !== "" && valOrGuard !== null && Number(valOrGuard) > 0 ? String(Number(valOrGuard)) : "";
      if (dealState.costSourceMarket !== "custom") {
        refreshDealBoundCostForCountryOrSource();
      }
    } else {
      dealState.selectedGuardRef = Number(valOrGuard) > 0 ? Number(valOrGuard) : 0;
      dealState.costCny = "";
    }

    saveDealForm();
    dEls.spuModal.classList.add("hidden");
    renderDealAll();

    if (isFullAccess()) {
      if (!dealState.costCny) {
        window.SwiftFXApp.showToast("该编码暂无财务结算价，请手填预估人民币结算价");
      } else {
        window.SwiftFXApp.showToast(`已带入：${title}（¥${dealState.costCny}）`);
      }
    } else {
      window.SwiftFXApp.showToast(`已选：${title}`);
    }
  }

  // =========================================================================
  // Dual-Key Price Policy & New Product Cloud Hot-Update Center Modal
  // =========================================================================

  function openUpdateCenter(tab) {
    const allowedTab = isFullAccess() ? (tab || "cloud") : "cloud";
    dealState.updateTab = allowedTab;
    renderUpdateModalBody();
    dEls.updateModal.classList.remove("hidden");
  }

  function renderUpdateModalBody() {
    const fullAllowed = isFullAccess();

    // Hide import & manual add tabs for Lite (Key B) or unauthorized users!
    dEls.updateTabBtns.forEach((b) => {
      const ut = b.getAttribute("data-utab");
      if (ut !== "cloud") {
        b.classList.toggle("view-hidden", !fullAllowed);
      }
      b.classList.toggle("active", ut === dealState.updateTab);
    });

    const cat = dealState.catalog;
    const role = getAccessRole();
    const roleDesc =
      role === "full"
        ? `🔑 <strong>全权限管理模式</strong>（可见全部结算价、毛利与保本指标）`
        : role === "lite"
        ? `🔒 <strong>一线谈单脱敏模式</strong>（仅展示 ROI 达标线与红绿灯结论，成本与毛利已物理隔离）`
        : `⚪ <strong>尚未激活</strong>（请输入管理密钥或谈单密钥）`;

    if (dealState.updateTab === "cloud" || !fullAllowed) {
      const isAdmin = isMacNativeAdmin() && fullAllowed;

      dEls.updateBody.innerHTML = `
        <div class="info-callout">
          当前权限：${roleDesc}<br>
          ${cat ? `产品库版本：<strong>${escapeHtml(cat.version)}</strong>（${cat.stats.spuCount} 系列 / ${cat.stats.pricedSkuCount} 款SKU）` : ""}
        </div>

        ${
          isAdmin
            ? `
          <div class="form-group">
            <label class="form-label">🔑 密钥 A：全权限管理密钥（管理层/核心授权人可见结算价与毛利）</label>
            <div style="display:flex;gap:7px">
              <input id="adminFullKeyInput" class="form-input" type="text" value="${escapeHtml(dealState.teamKey)}" placeholder="设置全权限管理密钥" />
              <button id="btnCopyFullLink" class="small-btn primary" style="white-space:nowrap">🔗 复制全权限链接</button>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">🔒 密钥 B：一线谈单脱敏密钥（隐藏结算价与毛利，仅看 ROAS 达标与红绿灯）</label>
            <div style="display:flex;gap:7px">
              <input id="adminLiteKeyInput" class="form-input" type="text" value="${escapeHtml(dealState.adminLiteKey)}" placeholder="设置一线谈单脱敏密钥" />
              <button id="btnCopyLiteLink" class="small-btn" style="white-space:nowrap;border-color:var(--accent);color:var(--accent)">🔗 复制脱敏版链接</button>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">本次发布版本号备注</label>
            <input id="adminVersionInput" class="form-input" type="text" value="${escapeHtml(cat ? cat.version : "2026-12 双星分级版")}" />
          </div>

          <button id="btnAdminCloudPush" class="deal-primary-btn" style="width:100%;margin-bottom:10px;background:linear-gradient(135deg,#2563eb,#0891b2)" ${dealState.isPublishing ? "disabled" : ""}>
            ${dealState.isPublishing ? "☁️ 正在本地生成双权限加密包并上传…" : "☁️ 一键双密钥加密上传云端（全权限包 + 脱敏包同步更新）"}
          </button>
        `
            : `
          <div class="form-group">
            <label class="form-label">输入或切换授权密钥（支持粘贴飞书专属激活链接）</label>
            <input id="clientKeyInput" class="form-input" type="text" value="${escapeHtml(dealState.teamKey)}" placeholder="输入管理密钥或一线谈单密钥" />
          </div>
          <button id="btnCloudPullNow" class="deal-primary-btn" style="width:100%">
            ${dealState.isCloudSyncing ? "正在同步…" : "🔄 验证密钥并联网同步最新产品库"}
          </button>
        `
        }
        <button id="btnForceUiUpgrade" class="small-btn" style="width:100%;margin-top:9px;padding:8px">⚡ 清理旧缓存并刷新到最新高清界面 (v3.3)</button>
      `;

      const forceBtn = document.getElementById("btnForceUiUpgrade");
      if (forceBtn) {
        forceBtn.addEventListener("click", async () => {
          try {
            if ("serviceWorker" in navigator) {
              const regs = await navigator.serviceWorker.getRegistrations();
              for (const r of regs) await r.unregister();
            }
            if ("caches" in window) {
              const keys = await caches.keys();
              for (const k of keys) await caches.delete(k);
            }
          } catch (_) {}
          window.location.replace(window.location.pathname + "?v=" + Date.now());
        });
      }

      const pullBtn = document.getElementById("btnCloudPullNow");
      if (pullBtn) {
        pullBtn.addEventListener("click", () => {
          const val = extractKeyFromInputOrHash(document.getElementById("clientKeyInput").value);
          if (!val) {
            window.SwiftFXApp.showToast("请输入授权密钥");
            return;
          }
          dealState.teamKey = val;
          checkCloudCatalogSync(true);
        });
      }

      const copyFullBtn = document.getElementById("btnCopyFullLink");
      if (copyFullBtn) {
        copyFullBtn.addEventListener("click", () => {
          const k = extractKeyFromInputOrHash(document.getElementById("adminFullKeyInput").value) || dealState.teamKey;
          const link = `${CLOUD_APP_URL}#fullkey=${encodeURIComponent(k)}`;
          window.SwiftFXApp.copyText(
            `【极速汇率 & 达人谈单算账 · 全权限管理专版】\n点击专属链接激活（含结算价、毛利与红黄双星选品库，请勿外传）：\n${link}`,
            "已复制【全权限管理版】飞书专属链接！"
          );
        });
      }

      const copyLiteBtn = document.getElementById("btnCopyLiteLink");
      if (copyLiteBtn) {
        copyLiteBtn.addEventListener("click", () => {
          const k = extractKeyFromInputOrHash(document.getElementById("adminLiteKeyInput").value) || dealState.adminLiteKey;
          if (!k) {
            window.SwiftFXApp.showToast("请先填写密钥 B（一线谈单脱敏密钥）");
            return;
          }
          const link = `${CLOUD_APP_URL}#roikey=${encodeURIComponent(k)}`;
          window.SwiftFXApp.copyText(
            `【极速汇率 & 达人谈单 ROI 测算工具】\n点击链接打开（iPhone Safari 点「分享 → 添加到主屏幕」即可全屏秒开），已自动同步各国热销星级与达人 ROI 达标测算：\n${link}`,
            "已复制【一线脱敏谈单版】飞书专属链接！"
          );
        });
      }

      const pushBtn = document.getElementById("btnAdminCloudPush");
      if (pushBtn) {
        pushBtn.addEventListener("click", publishDualCatalogToCloudFromMac);
      }
      return;
    }

    if (dealState.updateTab === "import") {
      dEls.updateBody.innerHTML = `
        <div class="info-callout">
          支持导入财务/ERP 导出的 <strong>Excel (<code>.xlsx</code>)、<code>.csv</code> 表格</strong>（自动识别 <code>SPU系列 / SKU / 品名 / 结算价</code>，并支持可选列 <code>国内排名 / 越南排名 / 马来排名 / 印尼排名 / 菲律宾排名 / 巴西排名</code> 自动打红黄星标！）。导入后切到「云端同步」点一下上传，两套密钥包将自动同步更新！
        </div>

        <div class="form-group">
          <label class="form-label">更新方式</label>
          <select id="importMergeMode" class="form-select">
            <option value="merge" selected>增量合并更新（推荐：上新品、调价格或更新各国Top15排名，保留现有数据）</option>
            <option value="replace">全量覆盖替换（适用：导入新月度完整版结算价总表）</option>
          </select>
        </div>

        <div class="form-group">
          <label class="form-label">新版本号标记</label>
          <input id="importVersionLabel" class="form-input" type="text" value="${new Date().toISOString().slice(0, 10)} 价格与星级更新版" />
        </div>

        <div class="form-group">
          <label class="form-label">选择本地 Excel (.xlsx) / .csv / .json 文件</label>
          <input id="importFileInput" class="form-input" type="file" accept=".csv,.xlsx,.json,.txt" />
        </div>

        <div style="display:flex;gap:8px;margin-top:12px">
          <button id="btnDownloadCsvTpl" class="small-btn" style="flex:1;padding:10px">📥 下载结算价+星级导入模板</button>
          ${cat ? `<button id="btnExportJsonBackup" class="small-btn" style="flex:1;padding:10px">💾 导出全权限备份包</button>` : ""}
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
          新品刚上市尚未进大表？5 秒手填录入后，在电脑端点「一键双密钥加密上传」即可同步给管理层与一线团队（一线自动只见新品名称与 ROI 达标线，不见结算底价）。
        </div>
        <div class="form-group">
          <label class="form-label">SPU 系列名称（必填）</label>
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
        <button id="btnSaveManualProduct" class="deal-primary-btn" style="width:100%;margin-top:6px">＋ 保存新品并带入测算</button>
      `;

      document.getElementById("btnSaveManualProduct").addEventListener("click", saveManualNewProduct);
    }
  }

  async function handleFileImport(e) {
    if (!isFullAccess()) return;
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
        if (fname.endsWith(".json") || text.trim().startsWith("{")) {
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

      nextCatalog.accessRole = "full";
      dealState.catalog = nextCatalog;
      await saveCatalogToDevice(nextCatalog).catch(() => {});
      renderDealAll();
      renderUpdateModalBody();
      window.SwiftFXApp.showToast(`✅ 导入成功！共 ${nextCatalog.stats.spuCount} 个系列 / ${nextCatalog.stats.pricedSkuCount} 款有价 SKU`);
    } catch (err) {
      window.SwiftFXApp.showToast(`导入失败：${err.message}`);
    }
  }

  async function saveManualNewProduct() {
    if (!isFullAccess()) return;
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
    nextCatalog.accessRole = "full";
    dealState.catalog = nextCatalog;
    await saveCatalogToDevice(nextCatalog).catch(() => {});

    applyPickedProduct(name, `${spu} · 手动录入`, sku, price, 0, {});
    dEls.updateModal.classList.add("hidden");
  }

  function downloadCsvTemplate() {
    const csv =
      "\uFEFFSPU系列名称,SKU编码,中文品名,人民币结算价(CNY),品类,国内排名,越南排名,马来排名,印尼排名,菲律宾排名,巴西排名\n" +
      "旗舰支架壳系列,DEMO-CASE-001,旗舰磁吸支架壳-6.9寸-黑色,85.00,手机壳,3,2,5,,,\n" +
      "高清钢化膜系列,DEMO-FILM-002,高清全屏保护膜-6.9寸(两片装),16.00,保护膜,1,1,3,,,\n";
    triggerDownload(csv, "极速汇率-新品结算价与各国星级导入模板.csv", "text/csv;charset=utf-8");
  }

  function exportLocalBackupJson() {
    if (!isFullAccess() || !dealState.catalog) return;
    triggerDownload(
      JSON.stringify(dealState.catalog),
      `极速汇率-全权限结算价备份-${new Date().toISOString().slice(0, 10)}.swiftfx.json`,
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
    if (dEls.tabVcBtn) {
      dEls.tabVcBtn.addEventListener("click", () => {
        if (!isFullAccess()) {
          window.SwiftFXApp.showToast("价值链测算仅对管理全权限密钥开放");
          return;
        }
        switchPrimaryView("vc");
      });
    }

    dEls.teamKeyUnlockBtn.addEventListener("click", () => {
      const val = extractKeyFromInputOrHash(dEls.teamKeyQuickInput.value);
      if (!val) {
        window.SwiftFXApp.showToast("请输入授权密钥或粘贴飞书专属链接");
        return;
      }
      dealState.teamKey = val;
      checkCloudCatalogSync(true);
    });

    dEls.openUpdateCenterBtn.addEventListener("click", () => openUpdateCenter("cloud"));
    dEls.selectedSpuBox.addEventListener("click", () => openSpuPicker(null));

    if (dEls.dealContinentSelect) {
      dEls.dealContinentSelect.addEventListener("change", (e) => {
        const nextCont = e.target.value;
        dealState.continentId = nextCont;
        const list = getCountriesByContinent(nextCont);
        if (list.length > 0) {
          applyCountryInDeal(list[0].code, false);
        }
      });
    }

    if (dEls.dealCountrySelect) {
      dEls.dealCountrySelect.addEventListener("change", (e) => {
        applyCountryInDeal(e.target.value, false);
      });
    }

    dEls.dealCurrencySelect.addEventListener("change", (e) => {
      const nextCurr = e.target.value;
      const oldCurr = dealState.targetCurrency;
      dealState.targetCurrency = nextCurr;
      // If flatFee or adBoost was following local currency, follow the newly selected currency cleanly
      if (dealState.flatFeeCurrency === oldCurr) dealState.flatFeeCurrency = nextCurr;
      if (dealState.adBoostCurrency === oldCurr) dealState.adBoostCurrency = nextCurr;
      dealState.lastEditedPriceSide = "local";
      saveDealForm();
      renderDealAll();
    });

    if (dEls.kolQuickModeBar) {
      dEls.kolQuickModeBar.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-kol-qmode]");
        if (!btn) return;
        const qm = btn.getAttribute("data-kol-qmode");
        const cObj = getGlobalCountry(dealState.countryCode);
        if (qm === "pure_comm") {
          dealState.flatFeeExpr = "0";
          dealState.adBoostMode = "pct";
          dealState.kolAdBoostPct = "0";
        } else if (qm === "comm_boost") {
          dealState.flatFeeExpr = "0";
          dealState.adBoostMode = "pct";
          dealState.kolAdBoostPct = String(cObj.kolAdBoostPct || 10);
        } else {
          dealState.flatFeeCurrency = dealState.targetCurrency;
          if (evaluateExpression(dealState.flatFeeExpr).value <= 0) {
            dealState.flatFeeExpr = String(cObj.defaultFlatFeeLocal || 300);
          }
          dealState.adBoostMode = "pct";
          if (evaluateExpression(dealState.kolAdBoostPct).value <= 0) {
            dealState.kolAdBoostPct = String(cObj.kolAdBoostPct || 10);
          }
        }
        saveDealForm();
        renderDealAll();
      });
    }

    function bindLiveField(inputEl, stateKey, side) {
      inputEl.addEventListener("input", (e) => {
        dealState[stateKey] = e.target.value;
        if (side) dealState.lastEditedPriceSide = side;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    dEls.costCnyInput.addEventListener("input", (e) => {
      dealState.costCny = e.target.value;
      dealState.costSourceMarket = "custom";
      saveDealForm();
      syncFormInputsFromState();
      evaluateDealAndRender();
    });
    if (dEls.dealCostSourceSelect) {
      dEls.dealCostSourceSelect.addEventListener("change", (e) => {
        const nextSrc = e.target.value;
        dealState.costSourceMarket = nextSrc;
        const bound = findBoundCatalogItem(
          dealState.selectedSpuIdx,
          dealState.selectedPmId,
          dealState.selectedCode,
          dealState.selectedTitle
        );
        if (bound && nextSrc !== "custom") {
          refreshDealBoundCostForCountryOrSource();
          saveDealForm();
          renderDealAll();
          const res = resolveProductCountryPrice(bound.item, dealState.countryCode, nextSrc);
          if (res) {
            window.SwiftFXApp.showToast(`结算价已切至：${res.matchedMarketFlag}${res.matchedMarketName} · ${res.model} (¥${res.price.toFixed(2)})`);
          }
        } else if (!bound && nextSrc !== "custom") {
          saveDealForm();
          openSpuPicker(null);
        }
      });
    }
    if (dEls.dealResetAutoCostBtn) {
      dEls.dealResetAutoCostBtn.addEventListener("click", () => {
        dealState.costSourceMarket = "auto";
        refreshDealBoundCostForCountryOrSource();
        saveDealForm();
        renderDealAll();
        window.SwiftFXApp.showToast("已恢复跟随当前所在国家 Pro Max 默认结算价");
      });
    }
    bindLiveField(dEls.priceLocalInput, "priceLocalExpr", "local");
    bindLiveField(dEls.priceCnyInput, "priceCnyExpr", "cny");
    bindLiveField(dEls.flatFeeInput, "flatFeeExpr");
    bindLiveField(dEls.kolCommInput, "kolCommissionPct");
    bindLiveField(dEls.sampleQtyInput, "sampleQty");
    bindLiveField(dEls.estOrdersInput, "estGrossOrders");
    bindLiveField(dEls.platFeeInput, "platformFeePct");
    bindLiveField(dEls.returnRateInput, "returnCancelPct");
    if (dEls.creatorCountInput) {
      bindLiveField(dEls.creatorCountInput, "creatorCount");
    }
    if (dEls.brandSubsidyShareInput) {
      bindLiveField(dEls.brandSubsidyShareInput, "brandSubsidySharePct");
    }

    if (dEls.dealSceneBar) {
      dEls.dealSceneBar.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-deal-scene]");
        if (!btn) return;
        const nextScene = btn.getAttribute("data-deal-scene");
        dealState.dealScene = nextScene;
        if (nextScene === "single_kol") {
          dealState.creatorCount = "1";
        } else if (nextScene === "live_session") {
          dealState.creatorCount = "1";
          if (evaluateExpression(dealState.totalSubsidyPct).value <= 0) {
            dealState.subsidyMode = "pct";
            dealState.totalSubsidyPct = "15";
            dealState.brandSubsidySharePct = "50";
          }
          if (evaluateExpression(dealState.estGrossOrders).value < 120) {
            dealState.estGrossOrders = "160";
          }
        } else if (nextScene === "batch_video") {
          if (evaluateExpression(dealState.creatorCount).value <= 1) {
            dealState.creatorCount = "10";
          }
          if (evaluateExpression(dealState.totalSubsidyPct).value <= 0) {
            dealState.subsidyMode = "pct";
            dealState.totalSubsidyPct = "12";
            dealState.brandSubsidySharePct = "50";
          }
          if (evaluateExpression(dealState.estGrossOrders).value < 150) {
            dealState.estGrossOrders = "250";
          }
        }
        saveDealForm();
        renderDealAll();
      });
    }

    if (dEls.subsidyQuickBar) {
      dEls.subsidyQuickBar.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-sub-q]");
        if (!btn) return;
        const sq = btn.getAttribute("data-sub-q");
        if (sq === "none") {
          dealState.subsidyMode = "pct";
          dealState.totalSubsidyPct = "0";
          dealState.totalSubsidyAmtExpr = "0";
        } else if (sq === "50_50") {
          if (evaluateExpression(dealState.totalSubsidyPct).value <= 0) {
            dealState.subsidyMode = "pct";
            dealState.totalSubsidyPct = "15";
          }
          dealState.brandSubsidySharePct = "50";
        } else if (sq === "plat_70") {
          if (evaluateExpression(dealState.totalSubsidyPct).value <= 0) {
            dealState.subsidyMode = "pct";
            dealState.totalSubsidyPct = "20";
          }
          dealState.brandSubsidySharePct = "30";
        } else if (sq === "brand_100") {
          if (evaluateExpression(dealState.totalSubsidyPct).value <= 0) {
            dealState.subsidyMode = "pct";
            dealState.totalSubsidyPct = "10";
          }
          dealState.brandSubsidySharePct = "100";
        }
        saveDealForm();
        renderDealAll();
      });
    }

    if (dEls.totalSubsidyPctInput) {
      dEls.totalSubsidyPctInput.addEventListener("input", (e) => {
        dealState.subsidyMode = "pct";
        dealState.totalSubsidyPct = e.target.value;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    if (dEls.totalSubsidyAmtInput) {
      dEls.totalSubsidyAmtInput.addEventListener("input", (e) => {
        dealState.subsidyMode = "amount";
        dealState.totalSubsidyAmtExpr = e.target.value;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    if (dEls.kolAdBoostPctInput) {
      dEls.kolAdBoostPctInput.addEventListener("input", (e) => {
        dealState.adBoostMode = "pct";
        dealState.kolAdBoostPct = e.target.value;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    if (dEls.kolAdBoostAmtInput) {
      dEls.kolAdBoostAmtInput.addEventListener("input", (e) => {
        dealState.adBoostMode = "amount";
        dealState.kolAdBoostAmtExpr = e.target.value;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    if (dEls.kolAdBoostCurrSelect) {
      dEls.kolAdBoostCurrSelect.addEventListener("change", (e) => {
        const oldCurr = dealState.adBoostCurrency;
        const nextCurr = e.target.value;
        if (dealState.adBoostMode === "amount") {
          const rates = window.SwiftFXApp.getEffectiveRates();
          const oldVal = evaluateExpression(dealState.kolAdBoostAmtExpr).value;
          const newVal = convertCurrency(oldVal, oldCurr, nextCurr, rates);
          const nMeta = CURRENCY_MAP[nextCurr] || { decimals: 2 };
          dealState.kolAdBoostAmtExpr = newVal > 0 ? String(Number(newVal.toFixed(nMeta.decimals === 0 ? 0 : 2))) : "0";
          dEls.kolAdBoostAmtInput.value = dealState.kolAdBoostAmtExpr;
        }
        dealState.adBoostCurrency = nextCurr;
        saveDealForm();
        evaluateDealAndRender();
      });
    }

    dEls.flatFeeCurrSelect.addEventListener("change", (e) => {
      dealState.flatFeeCurrency = e.target.value;
      saveDealForm();
      evaluateDealAndRender();
    });

    dEls.copyDealCardBtn.addEventListener("click", copyDealSummaryCard);

    // SPU Picker Modal
    dEls.closeSpuModal.addEventListener("click", () => {
      dealState._externalPickerCtx = null;
      dEls.spuModal.classList.add("hidden");
    });
    dEls.spuModal.addEventListener("click", (e) => {
      if (e.target === dEls.spuModal) {
        dealState._externalPickerCtx = null;
        dEls.spuModal.classList.add("hidden");
      }
    });
    dEls.spuSearchInput.addEventListener("input", (e) => {
      dealState.pickerQuery = e.target.value;
      renderSpuPicker();
    });
    if (dEls.spuPriceMarketSelect) {
      dEls.spuPriceMarketSelect.addEventListener("change", (e) => {
        dealState.pickerPriceMarket = e.target.value;
        renderSpuPicker();
      });
    }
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
          const extCtx = dealState._externalPickerCtx;
          const opCountry = (extCtx && extCtx.countryCode) || dealState.countryCode;
          const pInfo = isFullAccess() ? resolveProductCountryPrice(pm, opCountry, dealState.pickerPriceMarket) : null;
          const val = isFullAccess() ? (pInfo ? pInfo.price : pm.price) : pm.guardRef;
          const subTxt = pInfo
            ? `${pm.cat} · ${pInfo.matchedMarketFlag}${pInfo.matchedMarketName} (${pInfo.model})`
            : `${pm.cat}`;
          applyPickedProduct(pm.name, subTxt, (pInfo && pInfo.sku) || pm.id, val, pm.cnTier, pm.cTiers, {
            spuIdx: null,
            pmId: pm.id,
            costSourceMarket: dealState.pickerPriceMarket || "auto"
          });
        }
        return;
      }

      const spuSeriesBtn = e.target.closest("[data-pick-spu-series]");
      if (spuSeriesBtn && dealState.catalog) {
        const sIdx = Number(spuSeriesBtn.getAttribute("data-pick-spu-series"));
        const spu = (dealState.catalog.spuList || [])[sIdx];
        if (spu) {
          const extCtx = dealState._externalPickerCtx;
          const opCountry = (extCtx && extCtx.countryCode) || dealState.countryCode;
          const pInfo = isFullAccess() ? resolveProductCountryPrice(spu, opCountry, dealState.pickerPriceMarket) : null;
          const val = isFullAccess() ? (pInfo ? pInfo.price : (spu.medP || spu.repPrice)) : spu.guardRef;
          const subTxt = isFullAccess() && pInfo
            ? `${spu.cat} · ${pInfo.matchedMarketFlag}${pInfo.matchedMarketName} (${pInfo.model})${pInfo.sku ? " · " + pInfo.sku : ""}`
            : `${spu.cat} · 主力系列`;
          applyPickedProduct(spu.name, subTxt, (pInfo && pInfo.sku) || spu.repSku || `SPU-${spu.idx}`, val, spu.cnTier || 0, spu.cTiers || {}, {
            spuIdx: spu.idx,
            pmId: null,
            costSourceMarket: dealState.pickerPriceMarket || "auto"
          });
        }
        return;
      }

      const skuCard = e.target.closest("[data-pick-sku]");
      if (skuCard && dealState.catalog) {
        const sIdx = Number(skuCard.getAttribute("data-pick-spu-idx"));
        const parentSpu = (dealState.catalog.spuList || [])[sIdx] || {};
        applyPickedProduct(
          skuCard.getAttribute("data-pick-name"),
          `${skuCard.getAttribute("data-pick-ser")} · SKU: ${skuCard.getAttribute("data-pick-sku")}`,
          skuCard.getAttribute("data-pick-sku"),
          skuCard.getAttribute("data-pick-val"),
          parentSpu.cnTier || 0,
          parentSpu.cTiers || {},
          {
            spuIdx: Number.isFinite(sIdx) ? sIdx : null,
            pmId: null,
            costSourceMarket: "custom"
          }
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
        const ut = btn.getAttribute("data-utab");
        if (ut !== "cloud" && !isFullAccess()) return;
        dealState.updateTab = ut;
        renderUpdateModalBody();
      });
    });

    window.SwiftFXApp.onRatesUpdated(() => {
      if (dealState.activeView === "deal") {
        renderChannelSelectors();
        evaluateDealAndRender();
      }
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && dealState.teamKey && navigator.onLine !== false) {
        checkCloudCatalogSync(false);
      }
    });
  }

  window.FXDealBridge = {
    getAccessRole,
    isFullAccess,
    getCatalog: () => dealState.catalog,
    getActiveView: () => dealState.activeView,
    getCountryCode: () => dealState.countryCode,
    findBoundCatalogItem,
    buildCostSourceSelectHtml,
    formatCostSourceBadgeInfo,
    resolveProductCountryPrice,
    switchPrimaryView,
    openUpdateCenter,
    renderStarBadgesHtml,
    buildGroupedCountryOptionsHtml,
    openExternalSpuPicker: (ctx) => openSpuPicker(ctx),
    syncCountryFromExternal: (code) => {
      if (code && code !== dealState.countryCode) {
        applyCountryInDeal(code, true);
      }
    },
    onCountrySynced: (fn) => {
      if (typeof fn === "function") countrySyncListeners.push(fn);
    },
    onAccessChanged: (fn) => {
      if (typeof fn === "function") accessListeners.push(fn);
    },
    onViewChanged: (fn) => {
      if (typeof fn === "function") viewListeners.push(fn);
    }
  };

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
