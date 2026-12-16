// 出海算账通 (SwiftFX GTM) v3.0 — Tab 3: Country × Platform × Online/Offline Value-Chain UI Controller
// Strictly gated to Key A (Full Management Access); completely hidden & inactive under Key B (Lite BD Access).
// Features:
//   • 4 Collapsible Expense Macro-Modules (国家强制税费 / 平台与渠道扣率 / 头尾程物流履约 / 营销与达人投放)
//     with live header rollup badges (Total Rate % + Fee in CNY & Local Currency) so everything fits on 1 clean screen!
//   • Collapsible 3-Currency Summary Waterfall Table (Local Currency + CNY ¥ + Selectable 3rd Currency + %)
//   • Online B2C & Offline B2B (Master Distributor / Direct Big-Box KA / 3-Tier Dealer; FOB vs DDP)
//   • Per-(Country × BizType × Channel × Category) Local Template Save & 1-Tap Reset on Mobile & Mac

(function () {
  "use strict";

  const VC_STORAGE_KEYS = {
    STATE: "swiftfx_vc_state_v1",
    TEMPLATES: "swiftfx_vc_templates_v1"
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
    GLOBAL_CONTINENTS,
    getGlobalCountry,
    getCountriesByContinent
  } = window.FXGlobalCountries;

  const {
    VC_COUNTRIES,
    VC_CATEGORIES,
    VC_ONLINE_PLATFORMS,
    VC_OFFLINE_CHANNELS,
    VC_MARKETING_STAGES,
    getCountryByCode,
    getCategoryById,
    getOnlinePlatformById,
    getOfflineChannelById,
    mapCatalogCategoryToVcCat,
    buildDefaultBaselineParams,
    calculateValueChain
  } = window.FXValueChainEngine;

  const vcState = {
    continentId: "asia",
    countryCode: "VN",
    localCurrency: "VND",
    thirdCurrency: "USD",
    bizType: "online", // "online" | "offline"
    onlinePlatformId: "tiktok",
    offlineChannelId: "master_dist",
    categoryId: "case",

    // Selected SPU / Cost
    selectedTitle: "默认品类参考基准（可点此从 SPU 库选品带入）",
    selectedSub: "手机壳/支架壳 · 支持算式修改结算价",
    selectedCode: "",
    selectedSpuIdx: null,
    selectedPmId: null,
    costSourceMarket: "auto",
    selectedCnTier: 0,
    selectedCTiers: {},
    cogsCnyExpr: "42",

    // Price & Calculation Mode
    calcMode: "forward", // Online: "forward" | "reverse"; Offline: "forward_msrp" | "forward_sellin" | "reverse_cm2"
    priceLocalExpr: "590000", // Online Paid Price OR Offline Retail MSRP
    priceCnyExpr: "",
    sellInLocalExpr: "260000", // Offline Sell-in Price when calcMode === "forward_sellin"
    sellInCnyExpr: "",
    lastEditedPriceSide: "local",
    targetCm2PctExpr: "15",
    promoDiscountPctExpr: "0",

    // Module 1: Mandatory Country Taxes & Customs
    vatPctExpr: "8",
    vatMode: "inclusive",
    tariffPctExpr: "12",
    tariffBase: "cif",

    // Module 2: Platform Fees (Online) / Channel Margins & Rebates (Offline)
    platCommPctExpr: "8",
    paymentPromoPctExpr: "5.5",
    returnLossPctExpr: "6",
    retailerMarginPctExpr: "30",
    distMarginPctExpr: "16",
    subDistMarginPctExpr: "0",
    rebateMdfPctExpr: "4",
    rmaSparePctExpr: "2",
    creditTermPctExpr: "1",

    // Module 3: Cross-Border First-Leg & Local Fulfillment / Incoterms
    incoterm: "FOB", // "FOB" | "DDP"
    firstLegCnyExpr: "2.2",
    fulfillAmountExpr: "18000",
    fulfillCurrency: "VND",

    // Module 4: Marketing & KOL / Offline Co-Marketing
    adTacosPctExpr: "10",
    kolMktPctExpr: "10",
    coMktPctExpr: "3",

    // UI Collapse States (Default ALL 4 collapsed so user sees clean 1-screen macro overview!)
    openInputModules: {
      tax: false,
      platform: false,
      logistics: false,
      marketing: false
    },
    openTableModules: {
      tax: false,
      platform: false,
      logistics: false,
      marketing: false
    },

    savedTemplates: {},
    _lastResult: null
  };

  const vEls = {};

  function cacheVcDom() {
    vEls.vcWorkspace = document.getElementById("vcWorkspace");
    if (!vEls.vcWorkspace) return false;

    vEls.vcTemplateBadge = document.getElementById("vcTemplateBadge");
    vEls.vcSaveTplBtn = document.getElementById("vcSaveTplBtn");
    vEls.vcResetTplBtn = document.getElementById("vcResetTplBtn");

    vEls.vcContinentSelect = document.getElementById("vcContinentSelect");
    vEls.vcCountrySelect = document.getElementById("vcCountrySelect");
    vEls.vcLocalCurrencySelect = document.getElementById("vcLocalCurrencySelect");
    vEls.vcRatePill = document.getElementById("vcRatePill");

    vEls.vcBizOnlineBtn = document.getElementById("vcBizOnlineBtn");
    vEls.vcBizOfflineBtn = document.getElementById("vcBizOfflineBtn");
    vEls.vcChannelBar = document.getElementById("vcChannelBar");
    vEls.vcChannelDesc = document.getElementById("vcChannelDesc");
    vEls.vcCategoryBar = document.getElementById("vcCategoryBar");

    // Product & Anchor Price
    vEls.vcPickSpuBox = document.getElementById("vcPickSpuBox");
    vEls.vcSpuTitle = document.getElementById("vcSpuTitle");
    vEls.vcSpuStars = document.getElementById("vcSpuStars");
    vEls.vcSpuSub = document.getElementById("vcSpuSub");
    vEls.vcCostSourceWrap = document.getElementById("vcCostSourceWrap");
    vEls.vcCostSourceSelect = document.getElementById("vcCostSourceSelect");
    vEls.vcResetAutoCostBtn = document.getElementById("vcResetAutoCostBtn");
    vEls.vcCostSourceBadge = document.getElementById("vcCostSourceBadge");

    vEls.vcCogsInput = document.getElementById("vcCogsInput");
    vEls.vcCogsHint = document.getElementById("vcCogsHint");
    vEls.vcModeBar = document.getElementById("vcModeBar");

    vEls.vcForwardPriceWrap = document.getElementById("vcForwardPriceWrap");
    vEls.vcPriceLocalLabel = document.getElementById("vcPriceLocalLabel");
    vEls.vcPriceLocalInput = document.getElementById("vcPriceLocalInput");
    vEls.vcPriceLocalHint = document.getElementById("vcPriceLocalHint");
    vEls.vcPriceCnyLabel = document.getElementById("vcPriceCnyLabel");
    vEls.vcPriceCnyInput = document.getElementById("vcPriceCnyInput");
    vEls.vcPriceCnyHint = document.getElementById("vcPriceCnyHint");

    vEls.vcReverseTargetWrap = document.getElementById("vcReverseTargetWrap");
    vEls.vcTargetCm2Input = document.getElementById("vcTargetCm2Input");
    vEls.vcSolvedPriceHint = document.getElementById("vcSolvedPriceHint");

    // 4 Macro-Modules Accordion Controls
    vEls.vcToggleAllModsBtn = document.getElementById("vcToggleAllModsBtn");

    // Module 1: Tax
    vEls.vcModTaxCard = document.getElementById("vcModTaxCard");
    vEls.vcModTaxHead = document.getElementById("vcModTaxHead");
    vEls.vcModTaxSub = document.getElementById("vcModTaxSub");
    vEls.vcModTaxSummary = document.getElementById("vcModTaxSummary");
    vEls.vcVatLabel = document.getElementById("vcVatLabel");
    vEls.vcVatInput = document.getElementById("vcVatInput");
    vEls.vcVatModeSelect = document.getElementById("vcVatModeSelect");
    vEls.vcTariffInput = document.getElementById("vcTariffInput");
    vEls.vcTariffBaseSelect = document.getElementById("vcTariffBaseSelect");
    vEls.vcTariffFobNote = document.getElementById("vcTariffFobNote");

    // Module 2: Platform / Channel
    vEls.vcModPlatCard = document.getElementById("vcModPlatCard");
    vEls.vcModPlatHead = document.getElementById("vcModPlatHead");
    vEls.vcModPlatTitle = document.getElementById("vcModPlatTitle");
    vEls.vcModPlatSub = document.getElementById("vcModPlatSub");
    vEls.vcModPlatSummary = document.getElementById("vcModPlatSummary");
    vEls.vcOnlinePlatFields = document.getElementById("vcOnlinePlatFields");
    vEls.vcOfflineChanFields = document.getElementById("vcOfflineChanFields");

    vEls.vcPlatCommInput = document.getElementById("vcPlatCommInput");
    vEls.vcPayPromoInput = document.getElementById("vcPayPromoInput");
    vEls.vcReturnLossInput = document.getElementById("vcReturnLossInput");
    vEls.vcPromoDiscInput = document.getElementById("vcPromoDiscInput");

    vEls.vcRetailerMarginInput = document.getElementById("vcRetailerMarginInput");
    vEls.vcDistMarginInput = document.getElementById("vcDistMarginInput");
    vEls.vcSubDistMarginInput = document.getElementById("vcSubDistMarginInput");
    vEls.vcRebateMdfInput = document.getElementById("vcRebateMdfInput");
    vEls.vcRmaSpareInput = document.getElementById("vcRmaSpareInput");
    vEls.vcCreditTermInput = document.getElementById("vcCreditTermInput");

    // Module 3: Logistics & Incoterm
    vEls.vcModLogCard = document.getElementById("vcModLogCard");
    vEls.vcModLogHead = document.getElementById("vcModLogHead");
    vEls.vcModLogSub = document.getElementById("vcModLogSub");
    vEls.vcModLogSummary = document.getElementById("vcModLogSummary");
    vEls.vcIncotermRow = document.getElementById("vcIncotermRow");
    vEls.vcIncotermFobBtn = document.getElementById("vcIncotermFobBtn");
    vEls.vcIncotermDdpBtn = document.getElementById("vcIncotermDdpBtn");
    vEls.vcFirstLegInput = document.getElementById("vcFirstLegInput");
    vEls.vcFulfillInput = document.getElementById("vcFulfillInput");
    vEls.vcFulfillCurrSelect = document.getElementById("vcFulfillCurrSelect");

    // Module 4: Marketing & KOL
    vEls.vcModMktCard = document.getElementById("vcModMktCard");
    vEls.vcModMktHead = document.getElementById("vcModMktHead");
    vEls.vcModMktTitle = document.getElementById("vcModMktTitle");
    vEls.vcModMktSub = document.getElementById("vcModMktSub");
    vEls.vcModMktSummary = document.getElementById("vcModMktSummary");
    vEls.vcOnlineMktFields = document.getElementById("vcOnlineMktFields");
    vEls.vcOfflineMktFields = document.getElementById("vcOfflineMktFields");
    vEls.vcStageBar = document.getElementById("vcStageBar");
    vEls.vcAdTacosInput = document.getElementById("vcAdTacosInput");
    vEls.vcKolMktInput = document.getElementById("vcKolMktInput");
    vEls.vcCoMktInput = document.getElementById("vcCoMktInput");

    // Right Column: Summary Verdict, KPIs, 100% Bar & 3-Currency Table
    vEls.vcVerdictBanner = document.getElementById("vcVerdictBanner");
    vEls.vcVerdictTitle = document.getElementById("vcVerdictTitle");
    vEls.vcVerdictAdvice = document.getElementById("vcVerdictAdvice");
    vEls.vcKpiGrid = document.getElementById("vcKpiGrid");
    vEls.vcStackBar = document.getElementById("vcStackBar");
    vEls.vcStackLegend = document.getElementById("vcStackLegend");

    vEls.vcThirdCurrencySelect = document.getElementById("vcThirdCurrencySelect");
    vEls.vcToggleTableRowsBtn = document.getElementById("vcToggleTableRowsBtn");
    vEls.vcTableHeadLocal = document.getElementById("vcTableHeadLocal");
    vEls.vcTableHeadThird = document.getElementById("vcTableHeadThird");
    vEls.vcTableHeadPct = document.getElementById("vcTableHeadPct");
    vEls.vcTableBody = document.getElementById("vcTableBody");
    vEls.vcCopyCardBtn = document.getElementById("vcCopyCardBtn");

    return true;
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function isVcAllowed() {
    return Boolean(window.FXDealBridge && window.FXDealBridge.isFullAccess());
  }

  function getActiveChannelId() {
    return vcState.bizType === "offline" ? vcState.offlineChannelId : vcState.onlinePlatformId;
  }

  function getTemplateSlotKey(countryCode, bizType, channelId, categoryId) {
    return `${countryCode}__${bizType}__${channelId}__${categoryId}`;
  }

  function formatCompactCellAmount(amount, meta) {
    const abs = Math.abs(amount);
    const sign = amount < -0.0001 ? "-" : "";
    if (abs < 0.005) return "0";
    if (abs >= 1e8) {
      return `${sign}${(abs / 1e8).toFixed(2)}亿`;
    }
    if (abs >= 1e6 && meta && meta.decimals === 0) {
      return `${sign}${(abs / 1e4).toFixed(abs >= 1e7 ? 0 : 1)}万`;
    }
    return `${sign}${formatCurrencyAmount(abs, meta || { decimals: 2 })}`;
  }

  function formatHeaderModuleBadge(rollupRow, localMeta) {
    if (!rollupRow) return "--";
    const pct = Number.isFinite(rollupRow.pctMsrp) && vcState.bizType === "offline"
      ? rollupRow.pctMsrp
      : rollupRow.pctAnchor;
    const locShort = formatCompactCellAmount(rollupRow.local, localMeta);
    return `${pct.toFixed(1)}% · ¥${rollupRow.cny.toFixed(1)} (${localMeta.symbol}${locShort})`;
  }

  function loadVcPersisted() {
    try {
      const savedTpls = JSON.parse(localStorage.getItem(VC_STORAGE_KEYS.TEMPLATES) || "null");
      if (savedTpls && typeof savedTpls === "object") {
        vcState.savedTemplates = savedTpls;
      }

      const saved = JSON.parse(localStorage.getItem(VC_STORAGE_KEYS.STATE) || "null");
      if (saved && typeof saved === "object") {
        Object.assign(vcState, saved);
        if (vcState.countryCode) {
          const cObj = getGlobalCountry(vcState.countryCode);
          if (cObj) vcState.continentId = cObj.continent;
        }
        if (!vcState.openInputModules || typeof vcState.openInputModules !== "object") {
          vcState.openInputModules = { tax: false, platform: false, logistics: false, marketing: false };
        }
        if (!vcState.openTableModules || typeof vcState.openTableModules !== "object") {
          vcState.openTableModules = { tax: false, platform: false, logistics: false, marketing: false };
        }
      } else {
        applyPresetOrSavedTemplate(vcState.countryCode, vcState.bizType, getActiveChannelId(), vcState.categoryId, true);
      }
    } catch (_) {}
  }

  function saveVcState() {
    if (!isVcAllowed()) return;
    try {
      const toSave = Object.assign({}, vcState);
      delete toSave.savedTemplates;
      delete toSave._lastResult;
      localStorage.setItem(VC_STORAGE_KEYS.STATE, JSON.stringify(toSave));
    } catch (_) {}
  }

  function refreshVcBoundCostForCountryOrSource() {
    if (!isVcAllowed() || !window.FXDealBridge) return;
    if (vcState.costSourceMarket === "custom") return;
    const bound = window.FXDealBridge.findBoundCatalogItem(
      vcState.selectedSpuIdx,
      vcState.selectedPmId,
      vcState.selectedCode,
      vcState.selectedTitle
    );
    if (!bound) return;
    if (bound.kind === "spu") vcState.selectedSpuIdx = bound.item.idx;
    if (bound.kind === "pm") vcState.selectedPmId = bound.item.id;
    const res = window.FXDealBridge.resolveProductCountryPrice(
      bound.item,
      vcState.countryCode,
      vcState.costSourceMarket || "auto"
    );
    if (res && res.price > 0) {
      vcState.cogsCnyExpr = String(res.price);
      if (res.sku) vcState.selectedCode = res.sku;
      vcState.selectedSub = `${bound.item.cat} · ${res.matchedMarketFlag}${res.matchedMarketName} (${res.model})${res.sku ? " · " + res.sku : ""}`;
    }
  }

  function applyPresetOrSavedTemplate(countryCode, bizType, channelId, categoryId, updateSamplePrice) {
    const base = buildDefaultBaselineParams(countryCode, bizType, channelId, categoryId);
    const slotKey = getTemplateSlotKey(countryCode, bizType, channelId, categoryId);
    const customTpl = vcState.savedTemplates[slotKey];
    const merged = customTpl ? Object.assign({}, base, customTpl) : base;

    const oldCurrency = vcState.localCurrency;
    const newCurrency = merged.localCurrency || getCountryByCode(countryCode).currency;

    // Convert current price smoothly when switching country currency
    const rates = window.SwiftFXApp.getEffectiveRates();
    const oldCnyToLoc = convertCurrency(1, "CNY", oldCurrency, rates);
    const newCnyToLoc = convertCurrency(1, "CNY", newCurrency, rates);
    const newMeta = CURRENCY_MAP[newCurrency] || { decimals: 2 };

    const cObj = getCountryByCode(countryCode);
    vcState.continentId = cObj.continent || vcState.continentId;
    vcState.countryCode = countryCode;
    vcState.localCurrency = newCurrency;
    vcState.bizType = bizType;
    if (bizType === "offline") {
      vcState.offlineChannelId = channelId;
    } else {
      vcState.onlinePlatformId = channelId;
    }
    vcState.categoryId = categoryId;

    // If user hasn't picked a real SPU yet, update category default COGS; otherwise auto-update bound SPU to the selected country's Pro Max price!
    if (!vcState.selectedCode && vcState.selectedSpuIdx === null && !vcState.selectedPmId) {
      const catObj = getCategoryById(categoryId);
      vcState.cogsCnyExpr = String(catObj.defaultCogsCny);
      vcState.selectedTitle = `品类参考货本：${catObj.label}`;
      vcState.selectedSub = "点此从 SPU 产品库检索带入真实结算价";
    } else {
      refreshVcBoundCostForCountryOrSource();
    }

    // Ensure valid calcMode for current bizType
    if (bizType === "offline") {
      if (!["forward_msrp", "forward_sellin", "reverse_cm2"].includes(vcState.calcMode)) {
        vcState.calcMode = merged.calcMode || "forward_msrp";
      }
    } else {
      if (!["forward", "reverse"].includes(vcState.calcMode)) {
        vcState.calcMode = merged.calcMode || "forward";
      }
    }

    vcState.targetCm2PctExpr = String(merged.targetCm2Pct ?? (bizType === "offline" ? 18 : 15));
    vcState.promoDiscountPctExpr = String(merged.promoDiscountPct ?? 0);
    vcState.vatPctExpr = String(merged.vatPct ?? 0);
    vcState.vatMode = merged.vatMode || "inclusive";
    vcState.tariffPctExpr = String(merged.tariffPct ?? 10);
    vcState.tariffBase = merged.tariffBase || "cif";

    vcState.firstLegCnyExpr = String(merged.firstLegCny ?? 3.5);
    vcState.fulfillAmountExpr = String(merged.fulfillAmount ?? 0);
    vcState.fulfillCurrency = merged.fulfillCurrency || newCurrency;

    if (bizType === "offline") {
      vcState.incoterm = merged.incoterm || "FOB";
      vcState.retailerMarginPctExpr = String(merged.retailerMarginPct ?? 30);
      vcState.subDistMarginPctExpr = String(merged.subDistMarginPct ?? 0);
      vcState.distMarginPctExpr = String(merged.distMarginPct ?? 16);
      vcState.rebateMdfPctExpr = String(merged.rebateMdfPct ?? 4);
      vcState.rmaSparePctExpr = String(merged.rmaSparePct ?? 2);
      vcState.creditTermPctExpr = String(merged.creditTermPct ?? 1);
      vcState.coMktPctExpr = String(merged.coMktPct ?? 3);
    } else {
      vcState.platCommPctExpr = String(merged.platCommPct ?? 8);
      vcState.paymentPromoPctExpr = String(merged.paymentPromoPct ?? 5);
      vcState.returnLossPctExpr = String(merged.returnLossPct ?? 5);
      vcState.adTacosPctExpr = String(merged.adTacosPct ?? 10);
      vcState.kolMktPctExpr = String(merged.kolMktPct ?? 8);
    }

    if (updateSamplePrice) {
      const cObj = getCountryByCode(countryCode);
      vcState.priceLocalExpr = String(cObj.defaultSamplePriceLocal || 100);
      vcState.sellInLocalExpr = String(
        Number(((cObj.defaultSamplePriceLocal || 100) * 0.48).toFixed(newMeta.decimals === 0 ? 0 : 2))
      );
      vcState.lastEditedPriceSide = "local";
    } else if (oldCurrency !== newCurrency && oldCnyToLoc > 0 && newCnyToLoc > 0) {
      const oldPriceLoc = evaluateExpression(vcState.priceLocalExpr).value;
      if (oldPriceLoc > 0) {
        const converted = (oldPriceLoc / oldCnyToLoc) * newCnyToLoc;
        vcState.priceLocalExpr = String(Number(converted.toFixed(newMeta.decimals === 0 ? 0 : 2)));
      }
      const oldSellInLoc = evaluateExpression(vcState.sellInLocalExpr).value;
      if (oldSellInLoc > 0) {
        const convertedSellIn = (oldSellInLoc / oldCnyToLoc) * newCnyToLoc;
        vcState.sellInLocalExpr = String(Number(convertedSellIn.toFixed(newMeta.decimals === 0 ? 0 : 2)));
      }
      vcState.lastEditedPriceSide = "local";
    }

    // Keep 3rd currency distinct from localCurrency when convenient, unless user explicitly picked USD
    saveVcState();
  }

  function saveCurrentAsLocalTemplate() {
    const chId = getActiveChannelId();
    const slotKey = getTemplateSlotKey(vcState.countryCode, vcState.bizType, chId, vcState.categoryId);
    const tpl = {
      localCurrency: vcState.localCurrency,
      targetCm2Pct: evaluateExpression(vcState.targetCm2PctExpr).value,
      promoDiscountPct: evaluateExpression(vcState.promoDiscountPctExpr).value,
      vatPct: evaluateExpression(vcState.vatPctExpr).value,
      vatMode: vcState.vatMode,
      tariffPct: evaluateExpression(vcState.tariffPctExpr).value,
      tariffBase: vcState.tariffBase,
      firstLegCny: evaluateExpression(vcState.firstLegCnyExpr).value,
      fulfillAmount: evaluateExpression(vcState.fulfillAmountExpr).value,
      fulfillCurrency: vcState.fulfillCurrency,
      incoterm: vcState.incoterm,
      platCommPct: evaluateExpression(vcState.platCommPctExpr).value,
      paymentPromoPct: evaluateExpression(vcState.paymentPromoPctExpr).value,
      returnLossPct: evaluateExpression(vcState.returnLossPctExpr).value,
      retailerMarginPct: evaluateExpression(vcState.retailerMarginPctExpr).value,
      distMarginPct: evaluateExpression(vcState.distMarginPctExpr).value,
      subDistMarginPct: evaluateExpression(vcState.subDistMarginPctExpr).value,
      rebateMdfPct: evaluateExpression(vcState.rebateMdfPctExpr).value,
      rmaSparePct: evaluateExpression(vcState.rmaSparePctExpr).value,
      creditTermPct: evaluateExpression(vcState.creditTermPctExpr).value,
      adTacosPct: evaluateExpression(vcState.adTacosPctExpr).value,
      kolMktPct: evaluateExpression(vcState.kolMktPctExpr).value,
      coMktPct: evaluateExpression(vcState.coMktPctExpr).value,
      savedAt: new Date().toISOString()
    };

    vcState.savedTemplates[slotKey] = tpl;
    try {
      localStorage.setItem(VC_STORAGE_KEYS.TEMPLATES, JSON.stringify(vcState.savedTemplates));
    } catch (_) {}

    renderVcSelectors();
    const cObj = getCountryByCode(vcState.countryCode);
    const catObj = getCategoryById(vcState.categoryId);
    window.SwiftFXApp.showToast(`💾 已保存【${cObj.name} · ${catObj.shortLabel}】专属税费率模板`);
  }

  function resetCurrentTemplateToBaseline() {
    const chId = getActiveChannelId();
    const slotKey = getTemplateSlotKey(vcState.countryCode, vcState.bizType, chId, vcState.categoryId);
    delete vcState.savedTemplates[slotKey];
    try {
      localStorage.setItem(VC_STORAGE_KEYS.TEMPLATES, JSON.stringify(vcState.savedTemplates));
    } catch (_) {}
    applyPresetOrSavedTemplate(vcState.countryCode, vcState.bizType, chId, vcState.categoryId, false);
    renderVcAll();
    window.SwiftFXApp.showToast("↺ 已恢复该国×该渠道行业默认参考税费基线");
  }

  function maybeHydrateDefaultSpuFromCatalog() {
    if (!isVcAllowed()) return;
    const cat = window.FXDealBridge.getCatalog();
    if (!cat || !Array.isArray(cat.spuList) || cat.spuList.length === 0) return;

    if (vcState.selectedCode || vcState.selectedSpuIdx !== null || vcState.selectedPmId) {
      refreshVcBoundCostForCountryOrSource();
      return;
    }

    const topSpu =
      cat.spuList.find((s) => s.cnTier === 3 && s.cTiers && s.cTiers.VN === 3) || cat.spuList[0];
    if (topSpu && (topSpu.medP || topSpu.repPrice)) {
      vcState.selectedTitle = topSpu.name;
      vcState.selectedSpuIdx = topSpu.idx;
      vcState.selectedPmId = null;
      vcState.costSourceMarket = "auto";
      vcState.selectedCnTier = topSpu.cnTier || 0;
      vcState.selectedCTiers = topSpu.cTiers || {};
      const res = window.FXDealBridge.resolveProductCountryPrice(topSpu, vcState.countryCode, "auto");
      vcState.cogsCnyExpr = String((res && res.price) || topSpu.medP || topSpu.repPrice);
      vcState.selectedCode = (res && res.sku) || topSpu.repSku || `SPU-${topSpu.idx}`;
      vcState.selectedSub = res
        ? `${topSpu.cat} · ${res.matchedMarketFlag}${res.matchedMarketName} (${res.model}) · ${vcState.selectedCode}`
        : `${topSpu.cat} · 内部结算价已带入`;
      const mappedCat = mapCatalogCategoryToVcCat(topSpu.cat, topSpu.name);
      if (mappedCat !== vcState.categoryId) {
        applyPresetOrSavedTemplate(vcState.countryCode, vcState.bizType, getActiveChannelId(), mappedCat, false);
      }
      saveVcState();
    }
  }

  // =========================================================================
  // Rendering Selectors, Accordion States & Live Calculation
  // =========================================================================

  function renderVcSelectors() {
    if (!vEls.vcWorkspace || !isVcAllowed()) return;

    const cObj = getCountryByCode(vcState.countryCode);
    const chId = getActiveChannelId();
    const slotKey = getTemplateSlotKey(vcState.countryCode, vcState.bizType, chId, vcState.categoryId);
    const hasCustom = Boolean(vcState.savedTemplates[slotKey]);

    if (vEls.vcTemplateBadge) {
      vEls.vcTemplateBadge.textContent = hasCustom ? "★ 已启用已保存模板" : "行业参考基线(可改可存)";
      vEls.vcTemplateBadge.className = `vc-tpl-badge ${hasCustom ? "saved" : ""}`;
    }

    // 2-Step Continent -> Country Dropdowns (Global 5 Continents × 45 Countries!)
    if (vEls.vcContinentSelect) {
      vEls.vcContinentSelect.innerHTML = GLOBAL_CONTINENTS.map(
        (ct) => `<option value="${ct.id}" ${ct.id === vcState.continentId ? "selected" : ""}>${ct.label}</option>`
      ).join("");
    }
    if (vEls.vcCountrySelect && window.FXDealBridge) {
      vEls.vcCountrySelect.innerHTML = window.FXDealBridge.buildGroupedCountryOptionsHtml(
        vcState.continentId,
        vcState.countryCode
      );
    }

    // Local currency dropdown + live FX rate pill
    vEls.vcLocalCurrencySelect.innerHTML = CURRENCY_CATALOG.filter((c) => c.code !== "CNY")
      .map(
        (c) =>
          `<option value="${c.code}" ${c.code === vcState.localCurrency ? "selected" : ""}>${c.flag} ${c.code} · ${c.name}</option>`
      )
      .join("");

    // 3rd arbitrary currency dropdown (supports all 42 currencies!)
    vEls.vcThirdCurrencySelect.innerHTML = CURRENCY_CATALOG.map(
      (c) =>
        `<option value="${c.code}" ${c.code === vcState.thirdCurrency ? "selected" : ""}>${c.flag} ${c.code}</option>`
    ).join("");

    const rates = window.SwiftFXApp.getEffectiveRates();
    const cnyToLoc = convertCurrency(1, "CNY", vcState.localCurrency, rates);
    vEls.vcRatePill.textContent = `1 CNY = ${formatRateNumber(cnyToLoc)} ${vcState.localCurrency}`;

    // Business Type Toggle (Online vs Offline)
    vEls.vcBizOnlineBtn.classList.toggle("active", vcState.bizType === "online");
    vEls.vcBizOfflineBtn.classList.toggle("active", vcState.bizType === "offline");

    // Platform / Channel Buttons
    if (vcState.bizType === "online") {
      vEls.vcChannelBar.innerHTML = VC_ONLINE_PLATFORMS.map((p) => {
        const act = p.id === vcState.onlinePlatformId;
        return `<button class="vc-chip-btn ${act ? "active" : ""}" data-vc-channel="${p.id}" type="button">${p.label}</button>`;
      }).join("");
      vEls.vcChannelDesc.textContent = `线上 B2C 模式：自动带出 ${cObj.name} ${cObj.taxName}、进口关税及 ${getOnlinePlatformById(vcState.onlinePlatformId).label} 佣金履约基线`;
    } else {
      const offCh = getOfflineChannelById(vcState.offlineChannelId);
      vEls.vcChannelBar.innerHTML = VC_OFFLINE_CHANNELS.map((c) => {
        const act = c.id === vcState.offlineChannelId;
        return `<button class="vc-chip-btn ${act ? "active" : ""}" data-vc-channel="${c.id}" type="button">${c.label}</button>`;
      }).join("");
      vEls.vcChannelDesc.textContent = offCh.desc;
    }

    // Category 5-button grid
    vEls.vcCategoryBar.innerHTML = VC_CATEGORIES.map((cat) => {
      const act = cat.id === vcState.categoryId;
      return `<button class="vc-chip-btn ${act ? "active" : ""}" data-vc-cat="${cat.id}" type="button">${cat.label}</button>`;
    }).join("");

    // Product SPU Box + Red/Yellow Bestseller Stars + Country Settlement Price Source Selector
    vEls.vcSpuTitle.textContent = vcState.selectedTitle;
    vEls.vcSpuSub.textContent = vcState.selectedSub;
    if (window.FXDealBridge && vEls.vcSpuStars) {
      vEls.vcSpuStars.innerHTML = window.FXDealBridge.renderStarBadgesHtml(
        vcState.selectedCnTier,
        vcState.selectedCTiers,
        { code: cObj.code, name: cObj.name, flag: cObj.flag }
      );
    }
    if (window.FXDealBridge && vEls.vcCostSourceSelect) {
      const bound = window.FXDealBridge.findBoundCatalogItem(
        vcState.selectedSpuIdx,
        vcState.selectedPmId,
        vcState.selectedCode,
        vcState.selectedTitle
      );
      vEls.vcCostSourceSelect.innerHTML = window.FXDealBridge.buildCostSourceSelectHtml(
        bound,
        vcState.countryCode,
        vcState.costSourceMarket || "auto",
        vcState.cogsCnyExpr
      );
      const badgeInfo = window.FXDealBridge.formatCostSourceBadgeInfo(
        bound,
        vcState.countryCode,
        vcState.costSourceMarket || "auto",
        vcState.cogsCnyExpr
      );
      if (vEls.vcCostSourceBadge) {
        vEls.vcCostSourceBadge.textContent = badgeInfo.text;
        vEls.vcCostSourceBadge.className = badgeInfo.cls;
      }
      if (vEls.vcResetAutoCostBtn) {
        vEls.vcResetAutoCostBtn.classList.toggle("view-hidden", !badgeInfo.showReset);
      }
    }

    // Calculation Mode Pills
    if (vcState.bizType === "online") {
      const modes = [
        { id: "forward", label: "📈 填成交价 → 算毛利净利" },
        { id: "reverse", label: "🎯 填目标净利率 → 反推售价" }
      ];
      vEls.vcModeBar.innerHTML = modes
        .map(
          (m) =>
            `<button class="vc-mode-pill ${vcState.calcMode === m.id ? "active" : ""}" data-vc-mode="${m.id}" type="button">${m.label}</button>`
        )
        .join("");
    } else {
      const modes = [
        { id: "forward_msrp", label: "🏪 按终端零售价倒推" },
        { id: "forward_sellin", label: "🚢 按我方供货价正推" },
        { id: "reverse_cm2", label: "🎯 按目标净利反推" }
      ];
      vEls.vcModeBar.innerHTML = modes
        .map(
          (m) =>
            `<button class="vc-mode-pill ${vcState.calcMode === m.id ? "active" : ""}" data-vc-mode="${m.id}" type="button">${m.label}</button>`
        )
        .join("");
    }

    const isReverse = vcState.calcMode === "reverse" || vcState.calcMode === "reverse_cm2";
    vEls.vcForwardPriceWrap.classList.toggle("view-hidden", isReverse);
    vEls.vcReverseTargetWrap.classList.toggle("view-hidden", !isReverse);

    if (vcState.bizType === "offline" && vcState.calcMode === "forward_sellin") {
      vEls.vcPriceLocalLabel.textContent = `我方出货供货价 (${vcState.localCurrency})`;
      vEls.vcPriceCnyLabel.textContent = `或填折人民币供货价 (¥)`;
    } else if (vcState.bizType === "offline") {
      vEls.vcPriceLocalLabel.textContent = `线下终端零售价 MSRP (${vcState.localCurrency})`;
      vEls.vcPriceCnyLabel.textContent = `或填折人民币零售价 (¥)`;
    } else {
      vEls.vcPriceLocalLabel.textContent = `终端含税成交价 (${vcState.localCurrency})`;
      vEls.vcPriceCnyLabel.textContent = `或填折人民币售价 (¥)`;
    }

    // Fulfillment currency dropdown
    const fCurrs = [vcState.localCurrency, "CNY", "USD"].filter((v, i, a) => a.indexOf(v) === i);
    if (!fCurrs.includes(vcState.fulfillCurrency)) {
      vcState.fulfillCurrency = vcState.localCurrency;
    }
    vEls.vcFulfillCurrSelect.innerHTML = fCurrs
      .map((code) => `<option value="${code}" ${code === vcState.fulfillCurrency ? "selected" : ""}>${code}</option>`)
      .join("");

    // Online vs Offline visibility inside the 4 Macro-Modules
    const isOff = vcState.bizType === "offline";
    vEls.vcVatLabel.textContent = `${cObj.name} ${cObj.taxName} (%)`;
    vEls.vcTariffBaseSelect.parentElement.classList.toggle("view-hidden", isOff);
    vEls.vcTariffFobNote.classList.toggle("view-hidden", !isOff);
    vEls.vcTariffFobNote.textContent =
      vcState.incoterm === "DDP"
        ? "当前为 DDP 完税交货：进口关税按 CIF 货值计入我方成本"
        : "当前为 FOB 离岸交货：清关与进口关税由当地买方承担（我方税负记 0）";

    vEls.vcModPlatTitle.textContent = isOff ? "🏬 渠道各级扣率与返利售后" : "🛍️ 平台佣金与退货售后";
    vEls.vcOnlinePlatFields.classList.toggle("view-hidden", isOff);
    vEls.vcOfflineChanFields.classList.toggle("view-hidden", !isOff);

    vEls.vcIncotermRow.classList.toggle("view-hidden", !isOff);
    vEls.vcIncotermFobBtn.classList.toggle("active", vcState.incoterm === "FOB");
    vEls.vcIncotermDdpBtn.classList.toggle("active", vcState.incoterm === "DDP");

    vEls.vcModMktTitle.textContent = isOff ? "📣 线下市场共建与促销支持" : "📣 广告投流与达人推广";
    vEls.vcOnlineMktFields.classList.toggle("view-hidden", isOff);
    vEls.vcOfflineMktFields.classList.toggle("view-hidden", !isOff);

    if (!isOff && vEls.vcStageBar) {
      const currAd = Number(evaluateExpression(vcState.adTacosPctExpr).value);
      const currKol = Number(evaluateExpression(vcState.kolMktPctExpr).value);
      vEls.vcStageBar.innerHTML = VC_MARKETING_STAGES.map((st) => {
        const act = Math.abs(currAd - st.adTacosPct) < 0.05 && Math.abs(currKol - st.kolMktPct) < 0.05;
        return `<button class="vc-stage-pill ${act ? "active" : ""}" data-vc-stage="${st.id}" type="button">${st.label} (${st.adTacosPct}+${st.kolMktPct}%)</button>`;
      }).join("");
    }

    renderAccordionOpenStates();
    syncInputsFromVcState();
  }

  function renderAccordionOpenStates() {
    const map = [
      ["tax", vEls.vcModTaxCard],
      ["platform", vEls.vcModPlatCard],
      ["logistics", vEls.vcModLogCard],
      ["marketing", vEls.vcModMktCard]
    ];
    let anyOpen = false;
    for (const [k, cardEl] of map) {
      if (!cardEl) continue;
      const isOpen = Boolean(vcState.openInputModules[k]);
      if (isOpen) anyOpen = true;
      cardEl.classList.toggle("expanded", isOpen);
      const chev = cardEl.querySelector(".vc-mod-chevron");
      if (chev) chev.textContent = isOpen ? "▴" : "▾";
    }
    if (vEls.vcToggleAllModsBtn) {
      vEls.vcToggleAllModsBtn.textContent = anyOpen ? "▴ 全部收起" : "▾ 展开全部细项";
    }

    const anyTableOpen = Object.values(vcState.openTableModules).some(Boolean);
    if (vEls.vcToggleTableRowsBtn) {
      vEls.vcToggleTableRowsBtn.textContent = anyTableOpen ? "▴ 收起表内明细" : "▾ 展开表内明细";
    }
  }

  function setIfNotFocused(el, val) {
    if (el && document.activeElement !== el) {
      el.value = val;
    }
  }

  function syncInputsFromVcState() {
    setIfNotFocused(vEls.vcCogsInput, vcState.cogsCnyExpr);
    setIfNotFocused(vEls.vcTargetCm2Input, vcState.targetCm2PctExpr);
    setIfNotFocused(vEls.vcPromoDiscInput, vcState.promoDiscountPctExpr);

    setIfNotFocused(vEls.vcVatInput, vcState.vatPctExpr);
    if (vEls.vcVatModeSelect) vEls.vcVatModeSelect.value = vcState.vatMode;
    setIfNotFocused(vEls.vcTariffInput, vcState.tariffPctExpr);
    if (vEls.vcTariffBaseSelect) vEls.vcTariffBaseSelect.value = vcState.tariffBase;

    setIfNotFocused(vEls.vcPlatCommInput, vcState.platCommPctExpr);
    setIfNotFocused(vEls.vcPayPromoInput, vcState.paymentPromoPctExpr);
    setIfNotFocused(vEls.vcReturnLossInput, vcState.returnLossPctExpr);

    setIfNotFocused(vEls.vcRetailerMarginInput, vcState.retailerMarginPctExpr);
    setIfNotFocused(vEls.vcDistMarginInput, vcState.distMarginPctExpr);
    setIfNotFocused(vEls.vcSubDistMarginInput, vcState.subDistMarginPctExpr);
    setIfNotFocused(vEls.vcRebateMdfInput, vcState.rebateMdfPctExpr);
    setIfNotFocused(vEls.vcRmaSpareInput, vcState.rmaSparePctExpr);
    setIfNotFocused(vEls.vcCreditTermInput, vcState.creditTermPctExpr);

    setIfNotFocused(vEls.vcFirstLegInput, vcState.firstLegCnyExpr);
    setIfNotFocused(vEls.vcFulfillInput, vcState.fulfillAmountExpr);
    if (vEls.vcFulfillCurrSelect) vEls.vcFulfillCurrSelect.value = vcState.fulfillCurrency;

    setIfNotFocused(vEls.vcAdTacosInput, vcState.adTacosPctExpr);
    setIfNotFocused(vEls.vcKolMktInput, vcState.kolMktPctExpr);
    setIfNotFocused(vEls.vcCoMktInput, vcState.coMktPctExpr);
  }

  function evaluateAndRenderVc() {
    if (!vEls.vcWorkspace || !isVcAllowed()) return;

    const rates = window.SwiftFXApp.getEffectiveRates();
    const localCode = vcState.localCurrency;
    const thirdCode = vcState.thirdCurrency;
    const localMeta = CURRENCY_MAP[localCode] || CURRENCY_MAP.VND;
    const cnyMeta = CURRENCY_MAP.CNY;
    const thirdMeta = CURRENCY_MAP[thirdCode] || CURRENCY_MAP.USD;
    const cnyToLoc = convertCurrency(1, "CNY", localCode, rates);

    const cogsVal = evaluateExpression(vcState.cogsCnyExpr).value;
    if (cogsVal > 0) {
      const cogsLoc = cogsVal * cnyToLoc;
      const mag = formatChineseMagnitude(cogsLoc, localMeta.unitHint);
      vEls.vcCogsHint.textContent = `≈ ${localMeta.symbol}${formatCurrencyAmount(cogsLoc, localMeta)}${mag ? ` (${mag})` : ""}`;
    } else {
      vEls.vcCogsHint.textContent = "⚠️ 请输入 >0 结算价";
    }

    // Bidirectional Local <-> CNY Price Sync in Forward Modes
    const isSellInAnchor = vcState.bizType === "offline" && vcState.calcMode === "forward_sellin";
    const locKey = isSellInAnchor ? "sellInLocalExpr" : "priceLocalExpr";
    const cnyKey = isSellInAnchor ? "sellInCnyExpr" : "priceCnyExpr";

    let activeLocalPriceVal = 0;
    if (vcState.lastEditedPriceSide === "cny" && vcState[cnyKey] !== "") {
      const pCny = evaluateExpression(vcState[cnyKey]).value;
      activeLocalPriceVal = pCny * cnyToLoc;
      const dec = localMeta.decimals === 0 ? 0 : 2;
      vcState[locKey] = activeLocalPriceVal > 0 ? String(Number(activeLocalPriceVal.toFixed(dec))) : "0";
      setIfNotFocused(vEls.vcPriceLocalInput, vcState[locKey]);
      setIfNotFocused(vEls.vcPriceCnyInput, vcState[cnyKey]);
    } else {
      setIfNotFocused(vEls.vcPriceLocalInput, vcState[locKey]);
      activeLocalPriceVal = evaluateExpression(vcState[locKey]).value;
      const eqCny = cnyToLoc > 0 ? activeLocalPriceVal / cnyToLoc : 0;
      setIfNotFocused(vEls.vcPriceCnyInput, eqCny > 0 ? eqCny.toFixed(2) : "");
    }

    const pMag = formatChineseMagnitude(activeLocalPriceVal, localMeta.unitHint);
    vEls.vcPriceLocalHint.textContent = pMag || "支持四则算式";

    const params = {
      countryCode: vcState.countryCode,
      localCurrency: localCode,
      thirdCurrency: thirdCode,
      bizType: vcState.bizType,
      calcMode: vcState.calcMode,
      cogsCny: cogsVal,
      priceLocal: isSellInAnchor ? 0 : activeLocalPriceVal,
      sellInLocal: isSellInAnchor ? activeLocalPriceVal : 0,
      targetCm2Pct: evaluateExpression(vcState.targetCm2PctExpr).value,
      promoDiscountPct: evaluateExpression(vcState.promoDiscountPctExpr).value,
      vatPct: evaluateExpression(vcState.vatPctExpr).value,
      vatMode: vcState.vatMode,
      tariffPct: evaluateExpression(vcState.tariffPctExpr).value,
      tariffBase: vcState.tariffBase,
      platCommPct: evaluateExpression(vcState.platCommPctExpr).value,
      paymentPromoPct: evaluateExpression(vcState.paymentPromoPctExpr).value,
      returnLossPct: evaluateExpression(vcState.returnLossPctExpr).value,
      retailerMarginPct: evaluateExpression(vcState.retailerMarginPctExpr).value,
      distMarginPct: evaluateExpression(vcState.distMarginPctExpr).value,
      subDistMarginPct: evaluateExpression(vcState.subDistMarginPctExpr).value,
      rebateMdfPct: evaluateExpression(vcState.rebateMdfPctExpr).value,
      rmaSparePct: evaluateExpression(vcState.rmaSparePctExpr).value,
      creditTermPct: evaluateExpression(vcState.creditTermPctExpr).value,
      incoterm: vcState.incoterm,
      firstLegCny: evaluateExpression(vcState.firstLegCnyExpr).value,
      fulfillAmount: evaluateExpression(vcState.fulfillAmountExpr).value,
      fulfillCurrency: vcState.fulfillCurrency,
      adTacosPct: evaluateExpression(vcState.adTacosPctExpr).value,
      kolMktPct: evaluateExpression(vcState.kolMktPctExpr).value,
      coMktPct: evaluateExpression(vcState.coMktPctExpr).value
    };

    const res = calculateValueChain(params, window.FXEngine, rates);
    vcState._lastResult = res;

    if (!res.ok) {
      vEls.vcVerdictBanner.className = "verdict-banner loss_unit";
      vEls.vcVerdictTitle.textContent = "⚠️ 请检查测算参数";
      vEls.vcVerdictAdvice.textContent = res.message;
      vEls.vcKpiGrid.innerHTML = "";
      vEls.vcStackBar.innerHTML = "";
      vEls.vcStackLegend.innerHTML = "";
      vEls.vcTableBody.innerHTML = "";
      if (vEls.vcSolvedPriceHint) vEls.vcSolvedPriceHint.textContent = res.message;
      return;
    }

    vEls.vcPriceCnyHint.textContent = `总倍率 ${res.pricingMultiple.toFixed(2)}x`;

    if (vcState.calcMode === "reverse" || vcState.calcMode === "reverse_cm2") {
      if (res.bizType === "offline") {
        vEls.vcSolvedPriceHint.textContent = `反推需我方供货价 ${localMeta.symbol}${formatCurrencyAmount(res.sellInLocal, localMeta)} (¥${res.sellInCny.toFixed(2)}) → 终端 MSRP ${localMeta.symbol}${formatCurrencyAmount(res.msrpLocal, localMeta)}`;
      } else {
        vEls.vcSolvedPriceHint.textContent = `反推所需终端成交价：${localMeta.symbol}${formatCurrencyAmount(res.paidLocal, localMeta)}（折 ¥${res.paidCny.toFixed(2)} / ${thirdMeta.symbol}${formatCurrencyAmount(res.paidThird, thirdMeta)}）`;
      }
    }

    // 1. Update 4 Collapsible Macro-Module Header Summary Pills!
    const mr = res.moduleRollups;
    vEls.vcModTaxSub.textContent = mr.tax.sub;
    vEls.vcModTaxSummary.textContent = formatHeaderModuleBadge(mr.tax, localMeta);

    vEls.vcModPlatSub.textContent = mr.platform.sub;
    vEls.vcModPlatSummary.textContent = formatHeaderModuleBadge(mr.platform, localMeta);

    vEls.vcModLogSub.textContent = mr.logistics.sub;
    vEls.vcModLogSummary.textContent = formatHeaderModuleBadge(mr.logistics, localMeta);

    vEls.vcModMktSub.textContent = mr.marketing.sub;
    vEls.vcModMktSummary.textContent = formatHeaderModuleBadge(mr.marketing, localMeta);

    // 2. Verdict Banner
    vEls.vcVerdictBanner.className = `verdict-banner ${res.verdict}`;
    vEls.vcVerdictTitle.textContent = res.verdictTitle;
    vEls.vcVerdictAdvice.textContent = res.verdictAdvice;

    // 3. 4-Card Executive KPI Grid
    const cm2Cls = res.cm2Cny >= 0 ? "pos" : "neg";
    const cm1Cls = res.cm1Cny >= 0 ? "" : "neg";

    if (res.bizType === "online") {
      const paidMag = formatChineseMagnitude(res.paidLocal, localMeta.unitHint);
      const beStr =
        res.breakEvenPaidLocal !== null
          ? `${localMeta.symbol}${formatCompactCellAmount(res.breakEvenPaidLocal, localMeta)} (¥${res.breakEvenPaidCny.toFixed(1)})`
          : "费率超限";

      vEls.vcKpiGrid.innerHTML = `
        <div class="kpi-box">
          <div class="kpi-label">终端实收成交价</div>
          <div class="kpi-main">${localMeta.symbol}${formatCompactCellAmount(res.paidLocal, localMeta)}</div>
          <div class="kpi-sub">¥${res.paidCny.toFixed(2)} · ${thirdMeta.symbol}${formatCurrencyAmount(res.paidThird, thirdMeta)}${paidMag ? ` · ${paidMag}` : ""}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">一阶毛利 CM1 (扣税/平台/物流)</div>
          <div class="kpi-main ${cm1Cls}">${res.cm1Pct.toFixed(1)}%</div>
          <div class="kpi-sub">¥${res.cm1Cny.toFixed(2)} · ${localMeta.symbol}${formatCompactCellAmount(res.cm1Local, localMeta)}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">经营净利 CM2 (扣广告达人)</div>
          <div class="kpi-main ${cm2Cls}">${res.cm2Pct.toFixed(1)}%</div>
          <div class="kpi-sub">净赚 ¥${res.cm2Cny.toFixed(2)} · ${thirdMeta.symbol}${formatCurrencyAmount(res.cm2Third, thirdMeta)}</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">保本售价底线 & 倍率</div>
          <div class="kpi-main">${res.pricingMultiple.toFixed(2)}x</div>
          <div class="kpi-sub">保本线 ${beStr}</div>
        </div>
      `;
    } else {
      const beSellInStr =
        res.breakEvenSellInCny !== null
          ? `¥${res.breakEvenSellInCny.toFixed(1)} (${localMeta.symbol}${formatCompactCellAmount(res.breakEvenSellInLocal, localMeta)})`
          : "扣率超限";

      vEls.vcKpiGrid.innerHTML = `
        <div class="kpi-box">
          <div class="kpi-label">我方供货价 (${res.incoterm} Sell-in)</div>
          <div class="kpi-main">${localMeta.symbol}${formatCompactCellAmount(res.sellInLocal, localMeta)}</div>
          <div class="kpi-sub">¥${res.sellInCny.toFixed(2)} · ${thirdMeta.symbol}${formatCurrencyAmount(res.sellInThird, thirdMeta)} (倍率 ${res.sellInMultiple.toFixed(2)}x)</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">线下终端零售价 (MSRP)</div>
          <div class="kpi-main">${localMeta.symbol}${formatCompactCellAmount(res.msrpLocal, localMeta)}</div>
          <div class="kpi-sub">¥${res.msrpCny.toFixed(2)} · 终端总倍率 ${res.pricingMultiple.toFixed(2)}x</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">我方经营净利 CM2</div>
          <div class="kpi-main ${cm2Cls}">${res.cm2Pct.toFixed(1)}%</div>
          <div class="kpi-sub">单件 ¥${res.cm2Cny.toFixed(2)} · 占零售价 ${res.cm2OnMsrpPct.toFixed(1)}%</div>
        </div>
        <div class="kpi-box">
          <div class="kpi-label">保本供货底线 (${res.incoterm})</div>
          <div class="kpi-main">CM1 ${res.cm1Pct.toFixed(1)}%</div>
          <div class="kpi-sub">保本供货 ${beSellInStr}</div>
        </div>
      `;
    }

    // 4. 100% Revenue Breakdown Visual Stacked Bar
    const posSegments = res.segments.filter((s) => s.pct > 0.2);
    const posTotal = posSegments.reduce((acc, s) => acc + s.pct, 0) || 100;
    vEls.vcStackBar.innerHTML = posSegments
      .map((s) => {
        const widthPct = Math.max(1.5, (s.pct / posTotal) * 100);
        return `<div class="vc-stack-seg" style="width:${widthPct.toFixed(2)}%;background:${s.color}" title="${escapeHtml(s.label)}: ${s.pct.toFixed(1)}%"></div>`;
      })
      .join("");

    vEls.vcStackLegend.innerHTML = res.segments
      .map(
        (s) => `
          <span class="vc-legend-item">
            <i style="background:${s.color}"></i>
            <span>${escapeHtml(s.label)} <strong>${s.pct.toFixed(1)}%</strong></span>
          </span>
        `
      )
      .join("");

    // 5. Collapsible 3-Currency Waterfall Summary Table
    vEls.vcTableHeadLocal.textContent = `${localCode} (${localMeta.symbol})`;
    vEls.vcTableHeadThird.textContent = `${thirdCode} (${thirdMeta.symbol})`;
    vEls.vcTableHeadPct.textContent = res.bizType === "offline" ? "占供货%" : "占比%";

    let tbodyHtml = "";
    for (const blk of res.tableBlocks) {
      if (blk.type === "static") {
        tbodyHtml += renderTripleTableRowHtml(blk.row, localMeta, cnyMeta, thirdMeta, res.bizType, {
          isCollapsible: false,
          isChild: false
        });
      } else if (blk.type === "module") {
        const modKey = blk.moduleKey;
        const isOpen = Boolean(vcState.openTableModules[modKey]);
        const children = (blk.rollup && blk.rollup.children) || [];
        const canExpand = children.length > 0;
        tbodyHtml += renderTripleTableRowHtml(blk.rollup, localMeta, cnyMeta, thirdMeta, res.bizType, {
          isCollapsible: canExpand,
          moduleKey: modKey,
          isOpen,
          isChild: false
        });
        if (isOpen && canExpand) {
          for (const child of children) {
            tbodyHtml += renderTripleTableRowHtml(child, localMeta, cnyMeta, thirdMeta, res.bizType, {
              isCollapsible: false,
              isChild: true
            });
          }
        }
      }
    }
    vEls.vcTableBody.innerHTML = tbodyHtml;
  }

  function renderTripleTableRowHtml(row, localMeta, cnyMeta, thirdMeta, bizType, opts) {
    const signPrefix = row.sign === "-" && row.cny > 0.005 ? "-" : "";
    const locTxt = `${signPrefix}${formatCompactCellAmount(row.local, localMeta)}`;
    const cnyTxt = `${signPrefix}${formatCompactCellAmount(row.cny, cnyMeta)}`;
    const thirdTxt = `${signPrefix}${formatCompactCellAmount(row.third, thirdMeta)}`;

    // For Offline items above Sell-in (MSRP, Retail VAT, Channel Margins), show % of MSRP with suffix '零' so it's crystal clear!
    let pctTxt = "";
    if (bizType === "offline" && ["msrp", "mod_retail_vat", "retail_vat", "mod_channel_take", "retailer_margin", "subdist_margin", "dist_margin"].includes(row.id)) {
      pctTxt = `${row.pctMsrp.toFixed(1)}%零`;
    } else {
      pctTxt = `${row.pctAnchor.toFixed(1)}%`;
    }

    const rowClasses = ["vc-tr"];
    if (row.isSubtotal) rowClasses.push("vc-tr-subtotal");
    if (row.isHighlight) rowClasses.push(row.cny >= 0 ? "vc-tr-cm2-pos" : "vc-tr-cm2-neg");
    if (opts.isCollapsible) rowClasses.push("vc-tr-module");
    if (opts.isChild) rowClasses.push("vc-tr-child");

    const dataAttr = opts.isCollapsible ? `data-vc-tbl-mod="${opts.moduleKey}"` : "";
    const chevronHtml = opts.isCollapsible
      ? `<span class="vc-tbl-chev">${opts.isOpen ? "▾" : "▸"}</span>`
      : "";

    return `
      <tr class="${rowClasses.join(" ")}" ${dataAttr}>
        <td class="vc-td-name">
          <div class="vc-td-title">${chevronHtml}<span>${escapeHtml(row.label)}</span></div>
          ${row.sub ? `<div class="vc-td-sub">${escapeHtml(row.sub)}</div>` : ""}
        </td>
        <td class="vc-td-num">${locTxt}</td>
        <td class="vc-td-num">${cnyTxt}</td>
        <td class="vc-td-num">${thirdTxt}</td>
        <td class="vc-td-pct">${pctTxt}</td>
      </tr>
    `;
  }

  function copyVcSummaryCard() {
    if (!isVcAllowed() || !vcState._lastResult || !vcState._lastResult.ok) {
      window.SwiftFXApp.showToast("请先完成有效价值链测算后再复制");
      return;
    }
    const r = vcState._lastResult;
    const cObj = getCountryByCode(vcState.countryCode);
    const catObj = getCategoryById(vcState.categoryId);
    const localMeta = CURRENCY_MAP[r.localCurrency] || CURRENCY_MAP.VND;
    const thirdMeta = CURRENCY_MAP[r.thirdCurrency] || CURRENCY_MAP.USD;
    const chLabel =
      r.bizType === "online"
        ? getOnlinePlatformById(vcState.onlinePlatformId).label
        : `${getOfflineChannelById(vcState.offlineChannelId).label} (${r.incoterm})`;

    const mr = r.moduleRollups;
    const vcBound = window.FXDealBridge
      ? window.FXDealBridge.findBoundCatalogItem(
          vcState.selectedSpuIdx,
          vcState.selectedPmId,
          vcState.selectedCode,
          vcState.selectedTitle
        )
      : null;
    const vcResP =
      vcBound && vcState.costSourceMarket !== "custom"
        ? window.FXDealBridge.resolveProductCountryPrice(vcBound.item, vcState.countryCode, vcState.costSourceMarket || "auto")
        : null;
    const vcCostSrcNote = vcResP
      ? ` [${vcResP.matchedMarketName}·${vcResP.model}]`
      : vcState.costSourceMarket === "custom"
      ? " [手填/指定SKU]"
      : "";
    const lines = [
      `⛓️ 【出海算账通 · 国家×渠道价值链测算卡】`,
      `• 国家/业态：${cObj.flag} ${cObj.name} ｜ ${r.bizType === "online" ? "线上电商 B2C" : "线下渠道 B2B"} · ${chLabel}`,
      `• 产品/品类：${vcState.selectedTitle}（${catObj.shortLabel} · 结算价 ¥${r.cogsCny.toFixed(2)}${vcCostSrcNote}）`,
      `• 实时汇率：1 CNY = ${formatRateNumber(r.cnyToLocal)} ${r.localCurrency} ｜ 1 CNY = ${formatRateNumber(r.cnyToThird)} ${r.thirdCurrency}`,
      `-------------------------`
    ];

    if (r.bizType === "online") {
      lines.push(
        `• ① 终端实收成交价：${localMeta.symbol}${formatCurrencyAmount(r.paidLocal, localMeta)} ${r.localCurrency} ｜ ¥${r.paidCny.toFixed(2)} ｜ ${thirdMeta.symbol}${formatCurrencyAmount(r.paidThird, thirdMeta)} ${r.thirdCurrency}（倍率 ${r.pricingMultiple.toFixed(2)}x）`,
        `• [-] 产品结算货本：¥${r.cogsCny.toFixed(2)}（${r.cogsPct.toFixed(1)}%）`,
        `• [-] 国家强制税费：¥${mr.tax.cny.toFixed(2)}（${mr.tax.pctAnchor.toFixed(1)}% · ${mr.tax.sub}）`,
        `• [-] 平台与退损费：¥${mr.platform.cny.toFixed(2)}（${mr.platform.pctAnchor.toFixed(1)}% · ${mr.platform.sub}）`,
        `• [-] 头尾程物流费：¥${mr.logistics.cny.toFixed(2)}（${mr.logistics.pctAnchor.toFixed(1)}%）`,
        `• = ② 一阶毛利 CM1：¥${r.cm1Cny.toFixed(2)}（${r.cm1Pct.toFixed(1)}%）`,
        `• [-] 营销与达人费：¥${mr.marketing.cny.toFixed(2)}（${mr.marketing.pctAnchor.toFixed(1)}% · ${mr.marketing.sub}）`,
        `• = ③ 经营净利 CM2：¥${r.cm2Cny.toFixed(2)} ｜ ${localMeta.symbol}${formatCurrencyAmount(r.cm2Local, localMeta)} ｜ ${thirdMeta.symbol}${formatCurrencyAmount(r.cm2Third, thirdMeta)}（净利率 ${r.cm2Pct.toFixed(1)}%）`,
        `• 保本成交底线价：${r.breakEvenPaidLocal !== null ? `${localMeta.symbol}${formatCurrencyAmount(r.breakEvenPaidLocal, localMeta)} (¥${r.breakEvenPaidCny.toFixed(2)})` : "费率超限"}`
      );
    } else {
      lines.push(
        `• ① 线下终端零售价 (MSRP)：${localMeta.symbol}${formatCurrencyAmount(r.msrpLocal, localMeta)} ${r.localCurrency} ｜ ¥${r.msrpCny.toFixed(2)}（零售总倍率 ${r.pricingMultiple.toFixed(2)}x）`,
        `• ② 我方出货供货价 (${r.incoterm})：${localMeta.symbol}${formatCurrencyAmount(r.sellInLocal, localMeta)} ｜ ¥${r.sellInCny.toFixed(2)} ｜ ${thirdMeta.symbol}${formatCurrencyAmount(r.sellInThird, thirdMeta)}（出货倍率 ${r.sellInMultiple.toFixed(2)}x）`,
        `• [-] 产品结算货本：¥${r.cogsCny.toFixed(2)}（占供货 ${r.cogsPct.toFixed(1)}%）`,
        `• [-] 国家税与清关：¥${mr.tax.cny.toFixed(2)}（${mr.tax.sub}）`,
        `• [-] 渠道毛利与返利：¥${mr.platform.cny.toFixed(2)}（${mr.platform.sub}）`,
        `• [-] ${r.incoterm} 物流送仓：¥${mr.logistics.cny.toFixed(2)}`,
        `• = ③ 我方一阶毛利 CM1：¥${r.cm1Cny.toFixed(2)}（占供货 ${r.cm1Pct.toFixed(1)}%）`,
        `• [-] 线下市场共建：¥${mr.marketing.cny.toFixed(2)}（占供货 ${mr.marketing.pctAnchor.toFixed(1)}%）`,
        `• = ④ 我方经营净利 CM2：¥${r.cm2Cny.toFixed(2)} ｜ ${thirdMeta.symbol}${formatCurrencyAmount(r.cm2Third, thirdMeta)}（占供货 ${r.cm2Pct.toFixed(1)}% · 占零售价 ${r.cm2OnMsrpPct.toFixed(1)}%）`
      );
    }

    lines.push(`• 诊断结论：${r.verdictTitle}`);
    window.SwiftFXApp.copyText(lines.join("\n"), "已复制三币种价值链测算卡，可直接粘贴至飞书");
  }

  function renderVcAll() {
    if (!vEls.vcWorkspace) return;
    if (!isVcAllowed()) {
      vEls.vcWorkspace.classList.add("view-hidden");
      return;
    }
    maybeHydrateDefaultSpuFromCatalog();
    renderVcSelectors();
    evaluateAndRenderVc();
  }

  // =========================================================================
  // Event Bindings
  // =========================================================================

  function bindVcEvents() {
    if (vEls.vcContinentSelect) {
      vEls.vcContinentSelect.addEventListener("change", (e) => {
        const nextCont = e.target.value;
        vcState.continentId = nextCont;
        const list = getCountriesByContinent(nextCont);
        if (list.length > 0) {
          const newCode = list[0].code;
          const cObj = getCountryByCode(newCode);
          if (vcState.bizType === "online") {
            vcState.onlinePlatformId = cObj.defaultOnlinePlatform || vcState.onlinePlatformId;
          }
          applyPresetOrSavedTemplate(newCode, vcState.bizType, getActiveChannelId(), vcState.categoryId, false);
          renderVcAll();
          if (window.FXDealBridge) window.FXDealBridge.syncCountryFromExternal(newCode);
        }
      });
    }

    if (vEls.vcCountrySelect) {
      vEls.vcCountrySelect.addEventListener("change", (e) => {
        const newCode = e.target.value;
        const cObj = getCountryByCode(newCode);
        if (vcState.bizType === "online") {
          vcState.onlinePlatformId = cObj.defaultOnlinePlatform || vcState.onlinePlatformId;
        }
        applyPresetOrSavedTemplate(newCode, vcState.bizType, getActiveChannelId(), vcState.categoryId, false);
        renderVcAll();
        if (window.FXDealBridge) window.FXDealBridge.syncCountryFromExternal(newCode);
      });
    }

    vEls.vcLocalCurrencySelect.addEventListener("change", (e) => {
      const newCurr = e.target.value;
      const rates = window.SwiftFXApp.getEffectiveRates();
      const oldToCny = convertCurrency(1, vcState.localCurrency, "CNY", rates);
      const cnyToNew = convertCurrency(1, "CNY", newCurr, rates);
      const newMeta = CURRENCY_MAP[newCurr] || { decimals: 2 };

      const oldLocVal = evaluateExpression(vcState.priceLocalExpr).value;
      if (oldLocVal > 0 && oldToCny > 0 && cnyToNew > 0) {
        vcState.priceLocalExpr = String(
          Number((oldLocVal * oldToCny * cnyToNew).toFixed(newMeta.decimals === 0 ? 0 : 2))
        );
      }
      vcState.localCurrency = newCurr;
      vcState.lastEditedPriceSide = "local";
      saveVcState();
      renderVcAll();
    });

    vEls.vcThirdCurrencySelect.addEventListener("change", (e) => {
      vcState.thirdCurrency = e.target.value;
      saveVcState();
      evaluateAndRenderVc();
    });

    vEls.vcBizOnlineBtn.addEventListener("click", () => {
      if (vcState.bizType === "online") return;
      vcState.bizType = "online";
      vcState.calcMode = "forward";
      applyPresetOrSavedTemplate(vcState.countryCode, "online", vcState.onlinePlatformId, vcState.categoryId, false);
      renderVcAll();
    });

    vEls.vcBizOfflineBtn.addEventListener("click", () => {
      if (vcState.bizType === "offline") return;
      vcState.bizType = "offline";
      vcState.calcMode = "forward_msrp";
      applyPresetOrSavedTemplate(vcState.countryCode, "offline", vcState.offlineChannelId, vcState.categoryId, false);
      renderVcAll();
    });

    vEls.vcChannelBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vc-channel]");
      if (!btn) return;
      const chId = btn.getAttribute("data-vc-channel");
      applyPresetOrSavedTemplate(vcState.countryCode, vcState.bizType, chId, vcState.categoryId, false);
      renderVcAll();
    });

    vEls.vcCategoryBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vc-cat]");
      if (!btn) return;
      const catId = btn.getAttribute("data-vc-cat");
      applyPresetOrSavedTemplate(vcState.countryCode, vcState.bizType, getActiveChannelId(), catId, false);
      renderVcAll();
    });

    vEls.vcSaveTplBtn.addEventListener("click", saveCurrentAsLocalTemplate);
    vEls.vcResetTplBtn.addEventListener("click", resetCurrentTemplateToBaseline);

    // Pick SPU from encrypted library (reusing Dual-Star Country-Aware SPU Modal!)
    vEls.vcPickSpuBox.addEventListener("click", () => {
      if (!window.FXDealBridge || !isVcAllowed()) return;
      const cObj = getCountryByCode(vcState.countryCode);
      window.FXDealBridge.openExternalSpuPicker({
        countryCode: cObj.code,
        countryName: cObj.name,
        countryFlag: cObj.flag,
        targetCurrency: vcState.localCurrency,
        costSourceMarket: vcState.costSourceMarket || "auto",
        onPick: (picked) => {
          vcState.selectedTitle = picked.title;
          vcState.selectedSub = picked.sub;
          vcState.selectedCode = picked.code;
          vcState.selectedSpuIdx = picked.spuIdx !== undefined ? picked.spuIdx : null;
          vcState.selectedPmId = picked.pmId || null;
          vcState.costSourceMarket = picked.costSourceMarket || "auto";
          vcState.selectedCnTier = picked.cnTier || 0;
          vcState.selectedCTiers = picked.cTiers || {};
          if (picked.costCny) {
            vcState.cogsCnyExpr = picked.costCny;
          }
          if (vcState.costSourceMarket !== "custom") {
            refreshVcBoundCostForCountryOrSource();
          }
          const inferredCat = mapCatalogCategoryToVcCat(picked.sub, picked.title);
          if (inferredCat !== vcState.categoryId) {
            applyPresetOrSavedTemplate(
              vcState.countryCode,
              vcState.bizType,
              getActiveChannelId(),
              inferredCat,
              false
            );
          }
          saveVcState();
          renderVcAll();
          window.SwiftFXApp.showToast(`已带入：${picked.title}${vcState.cogsCnyExpr ? `（结算价 ¥${vcState.cogsCnyExpr}）` : ""}`);
        }
      });
    });

    // Mode Switcher (Forward vs Reverse)
    vEls.vcModeBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vc-mode]");
      if (!btn) return;
      const nextMode = btn.getAttribute("data-vc-mode");
      // If switching from Reverse back to Forward, lock the last solved price into the input box seamlessly!
      if (
        (vcState.calcMode === "reverse" || vcState.calcMode === "reverse_cm2") &&
        vcState._lastResult &&
        vcState._lastResult.ok
      ) {
        const lMeta = CURRENCY_MAP[vcState.localCurrency] || { decimals: 2 };
        const dec = lMeta.decimals === 0 ? 0 : 2;
        if (vcState.bizType === "offline") {
          vcState.priceLocalExpr = String(Number(vcState._lastResult.msrpLocal.toFixed(dec)));
          vcState.sellInLocalExpr = String(Number(vcState._lastResult.sellInLocal.toFixed(dec)));
        } else {
          vcState.priceLocalExpr = String(Number(vcState._lastResult.paidLocal.toFixed(dec)));
        }
        vcState.lastEditedPriceSide = "local";
      }
      vcState.calcMode = nextMode;
      saveVcState();
      renderVcAll();
    });

    // 4 Collapsible Macro-Modules Toggle
    const modHeaders = [
      ["tax", vEls.vcModTaxHead],
      ["platform", vEls.vcModPlatHead],
      ["logistics", vEls.vcModLogHead],
      ["marketing", vEls.vcModMktHead]
    ];
    for (const [key, headEl] of modHeaders) {
      if (!headEl) continue;
      headEl.addEventListener("click", () => {
        vcState.openInputModules[key] = !vcState.openInputModules[key];
        saveVcState();
        renderAccordionOpenStates();
      });
    }

    vEls.vcToggleAllModsBtn.addEventListener("click", () => {
      const anyOpen = Object.values(vcState.openInputModules).some(Boolean);
      const next = !anyOpen;
      vcState.openInputModules = { tax: next, platform: next, logistics: next, marketing: next };
      saveVcState();
      renderAccordionOpenStates();
    });

    // Table Collapsible Macro Rows Toggle
    vEls.vcTableBody.addEventListener("click", (e) => {
      const tr = e.target.closest("[data-vc-tbl-mod]");
      if (!tr) return;
      const modKey = tr.getAttribute("data-vc-tbl-mod");
      vcState.openTableModules[modKey] = !vcState.openTableModules[modKey];
      saveVcState();
      renderAccordionOpenStates();
      evaluateAndRenderVc();
    });

    vEls.vcToggleTableRowsBtn.addEventListener("click", () => {
      const anyOpen = Object.values(vcState.openTableModules).some(Boolean);
      const next = !anyOpen;
      vcState.openTableModules = { tax: next, platform: next, logistics: next, marketing: next };
      saveVcState();
      renderAccordionOpenStates();
      evaluateAndRenderVc();
    });

    // Live Input Helpers
    function bindInput(el, stateKey, onExtra) {
      if (!el) return;
      el.addEventListener("input", (e) => {
        vcState[stateKey] = e.target.value;
        if (onExtra) onExtra(e.target.value);
        saveVcState();
        evaluateAndRenderVc();
      });
    }

    vEls.vcCogsInput.addEventListener("input", (e) => {
      vcState.cogsCnyExpr = e.target.value;
      vcState.costSourceMarket = "custom";
      saveVcState();
      renderVcSelectors();
      evaluateAndRenderVc();
    });
    if (vEls.vcCostSourceSelect) {
      vEls.vcCostSourceSelect.addEventListener("change", (e) => {
        const nextSrc = e.target.value;
        vcState.costSourceMarket = nextSrc;
        const bound = window.FXDealBridge
          ? window.FXDealBridge.findBoundCatalogItem(
              vcState.selectedSpuIdx,
              vcState.selectedPmId,
              vcState.selectedCode,
              vcState.selectedTitle
            )
          : null;
        if (bound && nextSrc !== "custom") {
          refreshVcBoundCostForCountryOrSource();
          saveVcState();
          renderVcAll();
          const res = window.FXDealBridge.resolveProductCountryPrice(bound.item, vcState.countryCode, nextSrc);
          if (res) {
            window.SwiftFXApp.showToast(`价值链结算价已切至：${res.matchedMarketFlag}${res.matchedMarketName} · ${res.model} (¥${res.price.toFixed(2)})`);
          }
        } else if (!bound && nextSrc !== "custom" && vEls.vcPickSpuBox) {
          saveVcState();
          vEls.vcPickSpuBox.click();
        }
      });
    }
    if (vEls.vcResetAutoCostBtn) {
      vEls.vcResetAutoCostBtn.addEventListener("click", () => {
        vcState.costSourceMarket = "auto";
        refreshVcBoundCostForCountryOrSource();
        saveVcState();
        renderVcAll();
        window.SwiftFXApp.showToast("已恢复跟随当前经营国家 Pro Max 默认结算价");
      });
    }
    vEls.vcPriceLocalInput.addEventListener("input", (e) => {
      const isSellIn = vcState.bizType === "offline" && vcState.calcMode === "forward_sellin";
      vcState[isSellIn ? "sellInLocalExpr" : "priceLocalExpr"] = e.target.value;
      vcState.lastEditedPriceSide = "local";
      saveVcState();
      evaluateAndRenderVc();
    });
    vEls.vcPriceCnyInput.addEventListener("input", (e) => {
      const isSellIn = vcState.bizType === "offline" && vcState.calcMode === "forward_sellin";
      vcState[isSellIn ? "sellInCnyExpr" : "priceCnyExpr"] = e.target.value;
      vcState.lastEditedPriceSide = "cny";
      saveVcState();
      evaluateAndRenderVc();
    });

    bindInput(vEls.vcTargetCm2Input, "targetCm2PctExpr");
    bindInput(vEls.vcPromoDiscInput, "promoDiscountPctExpr");
    bindInput(vEls.vcVatInput, "vatPctExpr");
    vEls.vcVatModeSelect.addEventListener("change", (e) => {
      vcState.vatMode = e.target.value;
      saveVcState();
      evaluateAndRenderVc();
    });
    bindInput(vEls.vcTariffInput, "tariffPctExpr");
    vEls.vcTariffBaseSelect.addEventListener("change", (e) => {
      vcState.tariffBase = e.target.value;
      saveVcState();
      evaluateAndRenderVc();
    });

    bindInput(vEls.vcPlatCommInput, "platCommPctExpr");
    bindInput(vEls.vcPayPromoInput, "paymentPromoPctExpr");
    bindInput(vEls.vcReturnLossInput, "returnLossPctExpr");

    bindInput(vEls.vcRetailerMarginInput, "retailerMarginPctExpr");
    bindInput(vEls.vcDistMarginInput, "distMarginPctExpr");
    bindInput(vEls.vcSubDistMarginInput, "subDistMarginPctExpr");
    bindInput(vEls.vcRebateMdfInput, "rebateMdfPctExpr");
    bindInput(vEls.vcRmaSpareInput, "rmaSparePctExpr");
    bindInput(vEls.vcCreditTermInput, "creditTermPctExpr");

    vEls.vcIncotermFobBtn.addEventListener("click", () => {
      vcState.incoterm = "FOB";
      saveVcState();
      renderVcAll();
    });
    vEls.vcIncotermDdpBtn.addEventListener("click", () => {
      vcState.incoterm = "DDP";
      saveVcState();
      renderVcAll();
    });

    bindInput(vEls.vcFirstLegInput, "firstLegCnyExpr");
    bindInput(vEls.vcFulfillInput, "fulfillAmountExpr");
    vEls.vcFulfillCurrSelect.addEventListener("change", (e) => {
      vcState.fulfillCurrency = e.target.value;
      saveVcState();
      evaluateAndRenderVc();
    });

    vEls.vcStageBar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-vc-stage]");
      if (!btn) return;
      const st = VC_MARKETING_STAGES.find((x) => x.id === btn.getAttribute("data-vc-stage"));
      if (!st) return;
      vcState.adTacosPctExpr = String(st.adTacosPct);
      vcState.kolMktPctExpr = String(st.kolMktPct);
      saveVcState();
      renderVcAll();
    });

    bindInput(vEls.vcAdTacosInput, "adTacosPctExpr");
    bindInput(vEls.vcKolMktInput, "kolMktPctExpr");
    bindInput(vEls.vcCoMktInput, "coMktPctExpr");

    vEls.vcCopyCardBtn.addEventListener("click", copyVcSummaryCard);

    // Sync with Live FX Rates & Dual-Key Permission Changes
    window.SwiftFXApp.onRatesUpdated(() => {
      if (isVcAllowed() && window.FXDealBridge.getActiveView() === "vc") {
        renderVcSelectors();
        evaluateAndRenderVc();
      }
    });

    if (window.FXDealBridge) {
      window.FXDealBridge.onAccessChanged((role) => {
        if (role !== "full") {
          // Immediately wipe sensitive in-memory result when downgraded to Lite/None!
          vcState._lastResult = null;
          if (vEls.vcWorkspace) vEls.vcWorkspace.classList.add("view-hidden");
        } else if (window.FXDealBridge.getActiveView() === "vc") {
          renderVcAll();
        }
      });

      window.FXDealBridge.onViewChanged((view) => {
        if (view === "vc" && isVcAllowed()) {
          renderVcAll();
        }
      });

      window.FXDealBridge.onCountrySynced((newCode) => {
        if (newCode && newCode !== vcState.countryCode) {
          const cObj = getCountryByCode(newCode);
          if (vcState.bizType === "online") {
            vcState.onlinePlatformId = cObj.defaultOnlinePlatform || vcState.onlinePlatformId;
          }
          applyPresetOrSavedTemplate(newCode, vcState.bizType, getActiveChannelId(), vcState.categoryId, false);
          if (isVcAllowed() && window.FXDealBridge.getActiveView() === "vc") {
            renderVcAll();
          }
        }
      });
    }
  }

  function initValueChainTab() {
    if (!cacheVcDom()) return;
    loadVcPersisted();
    bindVcEvents();
    if (isVcAllowed() && window.FXDealBridge && window.FXDealBridge.getActiveView() === "vc") {
      renderVcAll();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initValueChainTab);
  } else {
    initValueChainTab();
  }
})();
