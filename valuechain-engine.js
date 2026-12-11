// 出海算账通 (SwiftFX GTM) v3.0 — Country × Platform × Online/Offline Value-Chain Waterfall Engine
// Pure deterministic financial engine (Browser & Node.js compatible, Zero sensitive brand/cost data):
//   • Supports Online B2C Platforms (TikTok Shop, Shopee, Amazon FBA, Lazada, MercadoLibre, Ozon/WB, DTC)
//   • Supports Offline B2B Channels (Master Distributor, Direct Big-Box KA, 3-Tier Dealer Network) + FOB / DDP Incoterms
//   • 4 Macro-Block Rollup Architecture (国家强制税费 / 平台与渠道费用 / 头尾程物流履约 / 营销与达人投放)
//     with live module header summary (Total Rate % + 3-Currency Amount) & collapsible sub-items
//   • Simultaneous 3-Currency Output: Local Currency + CNY (¥) + Arbitrary 3rd Currency (default USD $)
//   • Forward Price → CM1/CM2 Waterfall AND Analytical Reverse Target CM2% → Required Selling Price / MSRP Solver

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    let globalReg = null;
    try { globalReg = require("./global-countries.js"); } catch (_) {}
    module.exports = factory(globalReg);
  } else {
    root.FXValueChainEngine = factory(root.FXGlobalCountries || null);
  }
})(typeof self !== "undefined" ? self : this, function (globalReg) {
  "use strict";

  // Fallback 12 Markets (automatically expanded to all 45 countries across 5 continents via FXGlobalCountries!)
  const FALLBACK_VC_COUNTRIES = [
    {
      code: "VN",
      name: "越南",
      flag: "🇻🇳",
      currency: "VND",
      taxName: "VAT 增值税",
      vatPct: 8,
      vatMode: "inclusive",
      defaultOnlinePlatform: "tiktok",
      defaultSamplePriceLocal: 590000,
      tariffs: { case: 12, film: 12, powerbank: 10, charger: 10, fan: 15 },
      firstLegCny: { case: 2.2, film: 1.8, powerbank: 6.5, charger: 3.5, fan: 9.5 },
      fulfillLocal: { case: 18000, film: 16000, powerbank: 24000, charger: 20000, fan: 28000 }
    },
    {
      code: "MY",
      name: "马来",
      flag: "🇲🇾",
      currency: "MYR",
      taxName: "SST / LVG税",
      vatPct: 10,
      vatMode: "inclusive",
      defaultOnlinePlatform: "shopee",
      defaultSamplePriceLocal: 109,
      tariffs: { case: 5, film: 5, powerbank: 5, charger: 5, fan: 8 },
      firstLegCny: { case: 2.6, film: 2.0, powerbank: 7.5, charger: 4.0, fan: 11.0 },
      fulfillLocal: { case: 4.2, film: 3.8, powerbank: 5.5, charger: 4.6, fan: 6.8 }
    },
    {
      code: "ID",
      name: "印尼",
      flag: "🇮🇩",
      currency: "IDR",
      taxName: "PPN 增值税",
      vatPct: 12,
      vatMode: "inclusive",
      defaultOnlinePlatform: "tiktok",
      defaultSamplePriceLocal: 399000,
      tariffs: { case: 12.5, film: 10, powerbank: 10, charger: 10, fan: 15 },
      firstLegCny: { case: 3.8, film: 3.0, powerbank: 10.5, charger: 5.5, fan: 15.0 },
      fulfillLocal: { case: 14000, film: 12500, powerbank: 19000, charger: 15500, fan: 23000 }
    },
    {
      code: "PH",
      name: "菲律宾",
      flag: "🇵🇭",
      currency: "PHP",
      taxName: "VAT 增值税",
      vatPct: 12,
      vatMode: "inclusive",
      defaultOnlinePlatform: "tiktok",
      defaultSamplePriceLocal: 1390,
      tariffs: { case: 7, film: 7, powerbank: 5, charger: 5, fan: 10 },
      firstLegCny: { case: 2.8, film: 2.2, powerbank: 8.5, charger: 4.5, fan: 12.0 },
      fulfillLocal: { case: 55, film: 48, powerbank: 72, charger: 60, fan: 88 }
    },
    {
      code: "TH",
      name: "泰国",
      flag: "🇹🇭",
      currency: "THB",
      taxName: "VAT 增值税",
      vatPct: 7,
      vatMode: "inclusive",
      defaultOnlinePlatform: "tiktok",
      defaultSamplePriceLocal: 850,
      tariffs: { case: 10, film: 10, powerbank: 10, charger: 10, fan: 12 },
      firstLegCny: { case: 2.4, film: 1.9, powerbank: 7.0, charger: 3.8, fan: 10.5 },
      fulfillLocal: { case: 32, film: 28, powerbank: 42, charger: 35, fan: 52 }
    },
    {
      code: "SG",
      name: "新加坡",
      flag: "🇸🇬",
      currency: "SGD",
      taxName: "GST 消费税",
      vatPct: 9,
      vatMode: "inclusive",
      defaultOnlinePlatform: "shopee",
      defaultSamplePriceLocal: 36,
      tariffs: { case: 0, film: 0, powerbank: 0, charger: 0, fan: 0 },
      firstLegCny: { case: 3.0, film: 2.4, powerbank: 8.0, charger: 4.5, fan: 11.5 },
      fulfillLocal: { case: 2.4, film: 2.1, powerbank: 3.2, charger: 2.6, fan: 3.9 }
    },
    {
      code: "IN",
      name: "印度",
      flag: "🇮🇳",
      currency: "INR",
      taxName: "GST 商品服务税",
      vatPct: 18,
      vatMode: "inclusive",
      defaultOnlinePlatform: "amazon",
      defaultSamplePriceLocal: 2299,
      tariffs: { case: 20, film: 15, powerbank: 20, charger: 20, fan: 20 },
      firstLegCny: { case: 4.2, film: 3.2, powerbank: 13.0, charger: 6.5, fan: 16.5 },
      fulfillLocal: { case: 85, film: 75, powerbank: 115, charger: 95, fan: 140 }
    },
    {
      code: "BR",
      name: "巴西",
      flag: "🇧🇷",
      currency: "BRL",
      taxName: "ICMS / 流转综合税",
      vatPct: 18,
      vatMode: "inclusive",
      defaultOnlinePlatform: "meli",
      defaultSamplePriceLocal: 179,
      tariffs: { case: 18, film: 16, powerbank: 18, charger: 18, fan: 20 },
      firstLegCny: { case: 6.5, film: 4.8, powerbank: 18.0, charger: 9.5, fan: 24.0 },
      fulfillLocal: { case: 16, film: 14, powerbank: 21, charger: 17.5, fan: 25 }
    },
    {
      code: "RU",
      name: "俄罗斯",
      flag: "🇷🇺",
      currency: "RUB",
      taxName: "NDS 增值税",
      vatPct: 20,
      vatMode: "inclusive",
      defaultOnlinePlatform: "ozon",
      defaultSamplePriceLocal: 2490,
      tariffs: { case: 6.5, film: 5, powerbank: 8, charger: 7.5, fan: 10 },
      firstLegCny: { case: 4.8, film: 3.6, powerbank: 12.5, charger: 6.8, fan: 17.0 },
      fulfillLocal: { case: 185, film: 165, powerbank: 240, charger: 205, fan: 290 }
    },
    {
      code: "MX",
      name: "墨西哥",
      flag: "🇲🇽",
      currency: "MXN",
      taxName: "IVA 增值税",
      vatPct: 16,
      vatMode: "inclusive",
      defaultOnlinePlatform: "meli",
      defaultSamplePriceLocal: 549,
      tariffs: { case: 15, film: 10, powerbank: 15, charger: 15, fan: 15 },
      firstLegCny: { case: 5.2, film: 3.9, powerbank: 14.5, charger: 7.8, fan: 19.5 },
      fulfillLocal: { case: 72, film: 65, powerbank: 92, charger: 78, fan: 112 }
    },
    {
      code: "GB",
      name: "英国/欧",
      flag: "🇬🇧",
      currency: "GBP",
      taxName: "UK/EU VAT 增值税",
      vatPct: 20,
      vatMode: "inclusive",
      defaultOnlinePlatform: "amazon",
      defaultSamplePriceLocal: 25.99,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.5 },
      firstLegCny: { case: 4.5, film: 3.4, powerbank: 13.5, charger: 7.0, fan: 18.0 },
      fulfillLocal: { case: 3.15, film: 2.95, powerbank: 3.85, charger: 3.45, fan: 4.65 }
    },
    {
      code: "US",
      name: "美国",
      flag: "🇺🇸",
      currency: "USD",
      taxName: "Sales Tax (平台代收填0)",
      vatPct: 0,
      vatMode: "addon",
      defaultOnlinePlatform: "amazon",
      defaultSamplePriceLocal: 29.99,
      tariffs: { case: 12.5, film: 10.5, powerbank: 18.4, charger: 15.0, fan: 17.5 },
      firstLegCny: { case: 4.2, film: 3.2, powerbank: 13.0, charger: 6.8, fan: 17.5 },
      fulfillLocal: { case: 4.25, film: 3.95, powerbank: 5.35, charger: 4.75, fan: 6.45 }
    }
  ];

  const VC_COUNTRIES =
    globalReg && Array.isArray(globalReg.GLOBAL_COUNTRIES) && globalReg.GLOBAL_COUNTRIES.length > 0
      ? globalReg.GLOBAL_COUNTRIES
      : FALLBACK_VC_COUNTRIES;

  const VC_CONTINENTS =
    globalReg && Array.isArray(globalReg.GLOBAL_CONTINENTS)
      ? globalReg.GLOBAL_CONTINENTS
      : [];

  // 5 Core Consumer Hardware Categories
  const VC_CATEGORIES = [
    {
      id: "case",
      label: "📱 手机壳/支架壳",
      shortLabel: "手机壳",
      defaultCogsCny: 42,
      defaultReturnLossPct: 4.5,
      matchCatalogCat: "手机壳"
    },
    {
      id: "film",
      label: "🛡️ 保护膜/镜头膜",
      shortLabel: "保护膜",
      defaultCogsCny: 26,
      defaultReturnLossPct: 5.0,
      matchCatalogCat: "钢化膜"
    },
    {
      id: "powerbank",
      label: "🔋 充电宝(纯电DG)",
      shortLabel: "充电宝",
      defaultCogsCny: 95,
      defaultReturnLossPct: 6.5,
      matchCatalogCat: "充电/电源"
    },
    {
      id: "charger",
      label: "🔌 充头/线/车载",
      shortLabel: "充头车载",
      defaultCogsCny: 58,
      defaultReturnLossPct: 5.0,
      matchCatalogCat: "充电/电源"
    },
    {
      id: "fan",
      label: "🌬️ 挂脖风扇/穿戴",
      shortLabel: "风扇穿戴",
      defaultCogsCny: 138,
      defaultReturnLossPct: 7.5,
      matchCatalogCat: "风扇/穿戴"
    }
  ];

  // Online B2C Platforms
  const VC_ONLINE_PLATFORMS = [
    {
      id: "tiktok",
      label: "🎵 TikTok Shop",
      platCommPct: 8.0,
      paymentPromoPct: 5.5,
      adTacosPct: 10.0,
      kolMktPct: 10.0,
      returnBoostPct: 1.5
    },
    {
      id: "shopee",
      label: "🧡 Shopee",
      platCommPct: 9.5,
      paymentPromoPct: 6.5,
      adTacosPct: 9.0,
      kolMktPct: 5.0,
      returnBoostPct: 0.5
    },
    {
      id: "amazon",
      label: "📦 Amazon FBA",
      platCommPct: 15.0,
      paymentPromoPct: 1.5,
      adTacosPct: 12.0,
      kolMktPct: 3.0,
      returnBoostPct: 2.0
    },
    {
      id: "lazada",
      label: "💙 Lazada",
      platCommPct: 8.5,
      paymentPromoPct: 5.5,
      adTacosPct: 8.5,
      kolMktPct: 4.5,
      returnBoostPct: 0.5
    },
    {
      id: "meli",
      label: "🤝 美客多 Meli",
      platCommPct: 16.0,
      paymentPromoPct: 2.0,
      adTacosPct: 9.0,
      kolMktPct: 3.0,
      returnBoostPct: 1.5
    },
    {
      id: "ozon",
      label: "🔵 Ozon / WB",
      platCommPct: 15.5,
      paymentPromoPct: 2.5,
      adTacosPct: 10.0,
      kolMktPct: 3.0,
      returnBoostPct: 1.5
    },
    {
      id: "dtc",
      label: "🌐 DTC 独立站",
      platCommPct: 2.0,
      paymentPromoPct: 3.9,
      adTacosPct: 22.0,
      kolMktPct: 8.0,
      returnBoostPct: 0.0
    }
  ];

  // Offline B2B Channels
  const VC_OFFLINE_CHANNELS = [
    {
      id: "master_dist",
      label: "🏢 国代/总代包销",
      incoterm: "FOB",
      retailerMarginPct: 30,
      subDistMarginPct: 0,
      distMarginPct: 16,
      rebateMdfPct: 4.0,
      rmaSparePct: 2.0,
      creditTermPct: 1.0,
      coMktPct: 3.0,
      desc: "品牌方 → 国家总代 → 终端零售门店（默认 FOB 离岸交货，清关关税由总代承担）"
    },
    {
      id: "direct_ka",
      label: "🏬 直供大型连锁 KA",
      incoterm: "DDP",
      retailerMarginPct: 35,
      subDistMarginPct: 0,
      distMarginPct: 0,
      rebateMdfPct: 8.0,
      rmaSparePct: 2.0,
      creditTermPct: 2.0,
      coMktPct: 4.0,
      desc: "品牌方本地仓直供大型 3C 连锁/APR（默认 DDP 完税送仓，需预留 KA 进场返利与账期成本）"
    },
    {
      id: "tier2_dealer",
      label: "🏪 总代+二批+门店三级",
      incoterm: "FOB",
      retailerMarginPct: 28,
      subDistMarginPct: 10,
      distMarginPct: 12,
      rebateMdfPct: 3.5,
      rmaSparePct: 2.0,
      creditTermPct: 1.0,
      coMktPct: 2.5,
      desc: "品牌方 → 国代 → 区域二批 → 通讯门店（渠道层级深，需严控终端倍率与乱价风险）"
    }
  ];

  // Marketing Stage Quick Presets (Online)
  const VC_MARKETING_STAGES = [
    { id: "launch", label: "🚀 新品冲榜", adTacosPct: 18, kolMktPct: 12 },
    { id: "steady", label: "⚖️ 日常稳态", adTacosPct: 10, kolMktPct: 6 },
    { id: "harvest", label: "💰 成熟利润", adTacosPct: 5, kolMktPct: 3 }
  ];

  function getCountryByCode(code) {
    return VC_COUNTRIES.find((c) => c.code === code) || VC_COUNTRIES[0];
  }

  function getCategoryById(catId) {
    return VC_CATEGORIES.find((c) => c.id === catId) || VC_CATEGORIES[0];
  }

  function getOnlinePlatformById(platId) {
    return VC_ONLINE_PLATFORMS.find((p) => p.id === platId) || VC_ONLINE_PLATFORMS[0];
  }

  function getOfflineChannelById(chId) {
    return VC_OFFLINE_CHANNELS.find((c) => c.id === chId) || VC_OFFLINE_CHANNELS[0];
  }

  function mapCatalogCategoryToVcCat(catalogCatStr, productTitle) {
    const s = `${catalogCatStr || ""} ${productTitle || ""}`.toLowerCase();
    if (/风扇|挂脖|穿戴|fan/.test(s)) return "fan";
    if (/充电宝|移动电源|power\s*bank|magsafe电|电池|5000|10000/.test(s)) return "powerbank";
    if (/充|线|车载|支架充|gan|氮化镓|charger|cable|car/.test(s)) return "charger";
    if (/膜|glass|film|screen|镜头/.test(s)) return "film";
    return "case";
  }

  function buildDefaultBaselineParams(countryCode, bizType, channelId, categoryId) {
    const country = getCountryByCode(countryCode);
    const cat = getCategoryById(categoryId);
    const tariffPct =
      country.tariffs && country.tariffs[cat.id] !== undefined ? country.tariffs[cat.id] : 10;
    const firstLegCny =
      country.firstLegCny && country.firstLegCny[cat.id] !== undefined ? country.firstLegCny[cat.id] : 4.0;
    const fulfillLocal =
      country.fulfillLocal && country.fulfillLocal[cat.id] !== undefined ? country.fulfillLocal[cat.id] : 0;

    if (bizType === "offline") {
      const ch = getOfflineChannelById(channelId);
      return {
        countryCode: country.code,
        localCurrency: country.currency,
        bizType: "offline",
        channelId: ch.id,
        categoryId: cat.id,
        calcMode: "forward_msrp", // "forward_msrp" | "forward_sellin" | "reverse_cm2"
        targetCm2Pct: 18,
        promoDiscountPct: 0,
        vatPct: country.vatPct,
        vatMode: country.vatMode,
        tariffPct,
        tariffBase: "cif",
        firstLegCny,
        fulfillAmount: fulfillLocal,
        fulfillCurrency: country.currency,
        incoterm: ch.incoterm,
        retailerMarginPct: ch.retailerMarginPct,
        subDistMarginPct: ch.subDistMarginPct,
        distMarginPct: ch.distMarginPct,
        rebateMdfPct: ch.rebateMdfPct,
        rmaSparePct: ch.rmaSparePct,
        creditTermPct: ch.creditTermPct,
        coMktPct: ch.coMktPct
      };
    }

    const plat = getOnlinePlatformById(channelId);
    return {
      countryCode: country.code,
      localCurrency: country.currency,
      bizType: "online",
      channelId: plat.id,
      categoryId: cat.id,
      calcMode: "forward", // "forward" | "reverse"
      targetCm2Pct: 15,
      promoDiscountPct: 0,
      vatPct: country.vatPct,
      vatMode: country.vatMode,
      returnLossPct: Number((cat.defaultReturnLossPct + (plat.returnBoostPct || 0)).toFixed(1)),
      tariffPct,
      tariffBase: "cif", // "cif" | "retail"
      firstLegCny,
      platCommPct: plat.platCommPct,
      paymentPromoPct: plat.paymentPromoPct,
      fulfillAmount: fulfillLocal,
      fulfillCurrency: country.currency,
      adTacosPct: plat.adTacosPct,
      kolMktPct: plat.kolMktPct
    };
  }

  function clampNum(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function makeTripleRow(spec, cnyAmount, cnyToLocal, cnyToThird, anchorCny, msrpCny) {
    const cny = Number.isFinite(cnyAmount) ? cnyAmount : 0;
    const local = cny * cnyToLocal;
    const third = cny * cnyToThird;
    const pctAnchor = anchorCny > 0 ? (cny / anchorCny) * 100 : 0;
    const pctMsrp = msrpCny > 0 ? (cny / msrpCny) * 100 : 0;
    return {
      id: spec.id,
      label: spec.label,
      sub: spec.sub || "",
      moduleId: spec.moduleId || "",
      group: spec.group || "cost",
      sign: spec.sign || "-",
      isSubtotal: Boolean(spec.isSubtotal),
      isHighlight: Boolean(spec.isHighlight),
      cny,
      local,
      third,
      pctAnchor,
      pctMsrp
    };
  }

  /**
   * Core Online B2C Value-Chain Waterfall, 4-Macro-Module Rollups & Reverse Solver
   */
  function calculateOnlineValueChain(params, fxEngine, effectiveRates) {
    const localCode = params.localCurrency || "VND";
    const thirdCode = params.thirdCurrency || "USD";
    const cnyToLocal = fxEngine.convertCurrency(1, "CNY", localCode, effectiveRates);
    const cnyToThird = fxEngine.convertCurrency(1, "CNY", thirdCode, effectiveRates);

    if (!(cnyToLocal > 0) || !(cnyToThird > 0)) {
      return { ok: false, code: "BAD_FX", message: "汇率数据异常，请刷新汇率" };
    }

    const cogsCny = Number(params.cogsCny);
    if (!Number.isFinite(cogsCny) || cogsCny <= 0) {
      return { ok: false, code: "MISSING_COST", message: "请输入大于 0 的人民币结算价（或从 SPU 库选择产品）" };
    }

    const calcMode = params.calcMode === "reverse" ? "reverse" : "forward";
    const targetCm2Pct = clampNum(params.targetCm2Pct, -50, 85, 15);
    const promoDiscountPct = clampNum(params.promoDiscountPct, 0, 90, 0);
    const vatPct = clampNum(params.vatPct, 0, 100, 0);
    const vatMode = params.vatMode === "addon" ? "addon" : "inclusive";
    const returnLossPct = clampNum(params.returnLossPct, 0, 90, 5);
    const tariffPct = clampNum(params.tariffPct, 0, 200, 10);
    const tariffBase = params.tariffBase === "retail" ? "retail" : "cif";
    const firstLegCny = clampNum(params.firstLegCny, 0, 100000, 0);
    const platCommPct = clampNum(params.platCommPct, 0, 90, 8);
    const paymentPromoPct = clampNum(params.paymentPromoPct, 0, 90, 4);
    const adTacosPct = clampNum(params.adTacosPct, 0, 150, 10);
    const kolMktPct = clampNum(params.kolMktPct, 0, 95, 6);

    const fulfillRaw = clampNum(params.fulfillAmount, 0, 1e9, 0);
    const fulfillCurr = params.fulfillCurrency || localCode;
    const fulfillCny =
      fulfillCurr === "CNY"
        ? fulfillRaw
        : fxEngine.convertCurrency(fulfillRaw, fulfillCurr, "CNY", effectiveRates);

    // Variable ratios against Gross Paid Revenue (P_paid)
    const v = vatPct / 100;
    const alphaVat = vatMode === "inclusive" ? v / (1 + v) : v;
    const alphaRet = returnLossPct / 100;
    const tRate = tariffPct / 100;
    const alphaTariff = tariffBase === "retail" ? tRate : 0;
    const alphaComm = platCommPct / 100;
    const alphaPay = paymentPromoPct / 100;
    const alphaAd = adTacosPct / 100;
    const alphaKol = kolMktPct / 100;

    const totalVarRatioBeforeMkt = alphaVat + alphaRet + alphaTariff + alphaComm + alphaPay;
    const totalVarRatioAll = totalVarRatioBeforeMkt + alphaAd + alphaKol;

    const fixedTariffCny = tariffBase === "cif" ? (cogsCny + firstLegCny) * tRate : 0;
    const totalFixedCny = cogsCny + firstLegCny + fixedTariffCny + fulfillCny;

    const breakEvenDenom = 1 - totalVarRatioAll;
    const breakEvenPaidCny = breakEvenDenom > 0.0001 ? totalFixedCny / breakEvenDenom : null;
    const breakEvenPaidLocal = breakEvenPaidCny !== null ? breakEvenPaidCny * cnyToLocal : null;

    let paidCny = 0;
    if (calcMode === "reverse") {
      const tau = targetCm2Pct / 100;
      const denom = 1 - totalVarRatioAll - tau;
      if (denom <= 0.0001) {
        return {
          ok: false,
          code: "IMPOSSIBLE_MARGIN",
          message: `变动税费+平台+广宣+目标净利合计已达 ${((totalVarRatioAll + tau) * 100).toFixed(1)}%（≥100%），无法反推有限售价，请调低费率或目标利润率`
        };
      }
      paidCny = totalFixedCny / denom;
    } else {
      const paidLocalInput = Number(params.priceLocal);
      if (!Number.isFinite(paidLocalInput) || paidLocalInput <= 0) {
        return { ok: false, code: "BAD_PRICE", message: "请输入大于 0 的终端实收成交价" };
      }
      paidCny = paidLocalInput / cnyToLocal;
    }

    const paidLocal = paidCny * cnyToLocal;
    const discFactor = 1 - promoDiscountPct / 100;
    const msrpCny = discFactor > 0.01 ? paidCny / discFactor : paidCny;
    const msrpLocal = msrpCny * cnyToLocal;

    // Detailed items in CNY
    const vatCny = paidCny * alphaVat;
    const netRevExTaxCny = paidCny - vatCny;
    const tariffCny = tariffBase === "cif" ? fixedTariffCny : paidCny * alphaTariff;

    const platCommCny = paidCny * alphaComm;
    const paymentPromoCny = paidCny * alphaPay;
    const returnLossCny = paidCny * alphaRet;

    const adCny = paidCny * alphaAd;
    const kolCny = paidCny * alphaKol;

    // 4 Macro-Block Totals in CNY
    const modTaxCny = vatCny + tariffCny;
    const modPlatCny = platCommCny + paymentPromoCny + returnLossCny;
    const modLogCny = firstLegCny + fulfillCny;
    const modMktCny = adCny + kolCny;

    // Conservation check: CM1 = Paid - COGS - ModTax - ModPlat - ModLog
    const cm1Cny = paidCny - cogsCny - modTaxCny - modPlatCny - modLogCny;
    const cm1Pct = paidCny > 0 ? (cm1Cny / paidCny) * 100 : 0;

    // CM2 = CM1 - ModMkt
    const cm2Cny = cm1Cny - modMktCny;
    const cm2Pct = paidCny > 0 ? (cm2Cny / paidCny) * 100 : 0;
    const cm2OnNetExTaxPct = netRevExTaxCny > 0 ? (cm2Cny / netRevExTaxCny) * 100 : 0;
    const pricingMultiple = cogsCny > 0 ? paidCny / cogsCny : 0;
    const maxAdAndKolPct = cm1Pct;

    // Child Rows grouped by Macro-Block
    const rowPaid = makeTripleRow(
      {
        id: "paid_rev",
        label: "① 终端实收成交价 (含税基数)",
        sub: promoDiscountPct > 0.01 ? `划线原价折后实收 (-${promoDiscountPct}%) · 100%` : "消费者实际支付金额 = 100%",
        sign: "=",
        group: "rev",
        isSubtotal: true
      },
      paidCny,
      cnyToLocal,
      cnyToThird,
      paidCny,
      msrpCny
    );

    const rowCogs = makeTripleRow(
      {
        id: "cogs",
        label: "📦 产品结算货本 (COGS)",
        sub: `定价倍率 ${pricingMultiple.toFixed(2)}x`,
        sign: "-",
        group: "cogs"
      },
      cogsCny,
      cnyToLocal,
      cnyToThird,
      paidCny,
      msrpCny
    );

    const taxChildren = [
      makeTripleRow(
        {
          id: "vat",
          moduleId: "tax",
          label: `本国流转/消费税 (${vatPct}%)`,
          sub: vatMode === "inclusive" ? `价内含税分离 ÷(1+${vatPct}%)` : "按成交额价外直扣",
          sign: "-",
          group: "tax"
        },
        vatCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "tariff",
          moduleId: "tax",
          label: `目的国进口关税 (${tariffPct}%)`,
          sub: tariffBase === "cif" ? "按 CIF 申报货值 (货本+头程) 计征" : "按前台成交零售价计征",
          sign: "-",
          group: "tax"
        },
        tariffCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      )
    ];

    const platChildren = [
      makeTripleRow(
        {
          id: "plat_comm",
          moduleId: "platform",
          label: `平台类目佣金 (${platCommPct}%)`,
          sub: "平台交易佣金扣点",
          sign: "-",
          group: "platform"
        },
        platCommCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "pay_promo",
          moduleId: "platform",
          label: `支付通道与活动包 (${paymentPromoPct}%)`,
          sub: "支付手续费 + 免运/返现资源包(FSS/CCB)",
          sign: "-",
          group: "platform"
        },
        paymentPromoCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "return_loss",
          moduleId: "platform",
          label: `退货与售后净折损 (${returnLossPct}%)`,
          sub: "取消拒收/退货运费与货损净折算",
          sign: "-",
          group: "return"
        },
        returnLossCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      )
    ];

    const logChildren = [
      makeTripleRow(
        {
          id: "first_leg",
          moduleId: "logistics",
          label: "跨境头程干线物流",
          sub: "国内仓至目的国海/陆/空单件均摊",
          sign: "-",
          group: "logistics"
        },
        firstLegCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "fulfill",
          moduleId: "logistics",
          label: "本地尾程履约 / FBA 费",
          sub: "目的国 FBA / 官方仓 / 3PL 拣配尾程费",
          sign: "-",
          group: "logistics"
        },
        fulfillCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      )
    ];

    const mktChildren = [
      makeTripleRow(
        {
          id: "ad_tacos",
          moduleId: "marketing",
          label: `站内广告投放 TACoS (${adTacosPct}%)`,
          sub: "搜索/商品卡/直播付费投流占比",
          sign: "-",
          group: "mkt"
        },
        adCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "kol_mkt",
          moduleId: "marketing",
          label: `达人佣金与站外推广 (${kolMktPct}%)`,
          sub: "Affiliate 联盟佣金 + 坑位寄样分摊",
          sign: "-",
          group: "mkt"
        },
        kolCny,
        cnyToLocal,
        cnyToThird,
        paidCny,
        msrpCny
      )
    ];

    const rowCm1 = makeTripleRow(
      {
        id: "cm1",
        label: "② 履约后一阶毛利 (CM1)",
        sub: `扣税费/平台/物流后 · 广宣上限 ${cm1Pct.toFixed(1)}%`,
        sign: "=",
        group: "cm1",
        isSubtotal: true
      },
      cm1Cny,
      cnyToLocal,
      cnyToThird,
      paidCny,
      msrpCny
    );

    const rowCm2 = makeTripleRow(
      {
        id: "cm2",
        label: "③ 经营净贡献利润 (CM2)",
        sub: `占实收 ${cm2Pct.toFixed(1)}% · 占不含税净收 ${cm2OnNetExTaxPct.toFixed(1)}%`,
        sign: "=",
        group: "cm2",
        isSubtotal: true,
        isHighlight: true
      },
      cm2Cny,
      cnyToLocal,
      cnyToThird,
      paidCny,
      msrpCny
    );

    // 4 Macro-Block Rollups (Used both in Input Accordion Headers & Collapsible 3-Currency Table!)
    const moduleRollups = {
      tax: Object.assign(
        makeTripleRow(
          {
            id: "mod_tax",
            label: "🏛️ 国家强制税费合计",
            sub: `流转税 ${vatPct}% + 进口关税 ${tariffPct}%`,
            sign: "-",
            group: "tax"
          },
          modTaxCny,
          cnyToLocal,
          cnyToThird,
          paidCny,
          msrpCny
        ),
        { children: taxChildren, briefFormula: `流转税${vatPct}% + 关税${tariffPct}%` }
      ),
      platform: Object.assign(
        makeTripleRow(
          {
            id: "mod_platform",
            label: "🛍️ 平台与售后费用合计",
            sub: `佣金 ${platCommPct}% + 支付活动 ${paymentPromoPct}% + 退损 ${returnLossPct}%`,
            sign: "-",
            group: "platform"
          },
          modPlatCny,
          cnyToLocal,
          cnyToThird,
          paidCny,
          msrpCny
        ),
        {
          children: platChildren,
          briefFormula: `佣金${platCommPct}% + 支付${paymentPromoPct}% + 退损${returnLossPct}%`
        }
      ),
      logistics: Object.assign(
        makeTripleRow(
          {
            id: "mod_logistics",
            label: "🚢 头尾程物流履约合计",
            sub: `头程 ¥${firstLegCny.toFixed(1)} + 本地尾程 ¥${fulfillCny.toFixed(1)}`,
            sign: "-",
            group: "logistics"
          },
          modLogCny,
          cnyToLocal,
          cnyToThird,
          paidCny,
          msrpCny
        ),
        { children: logChildren, briefFormula: `头程 + 本地FBA/3PL尾程` }
      ),
      marketing: Object.assign(
        makeTripleRow(
          {
            id: "mod_marketing",
            label: "📣 营销与达人投放合计",
            sub: `广告 TACoS ${adTacosPct}% + 达人营销 ${kolMktPct}%`,
            sign: "-",
            group: "mkt"
          },
          modMktCny,
          cnyToLocal,
          cnyToThird,
          paidCny,
          msrpCny
        ),
        { children: mktChildren, briefFormula: `广告${adTacosPct}% + 达人${kolMktPct}%` }
      )
    };

    // Structured Macro Waterfall Blocks for Table Rendering
    const tableBlocks = [
      { type: "static", row: rowPaid },
      { type: "static", row: rowCogs },
      { type: "module", moduleKey: "tax", rollup: moduleRollups.tax },
      { type: "module", moduleKey: "platform", rollup: moduleRollups.platform },
      { type: "module", moduleKey: "logistics", rollup: moduleRollups.logistics },
      { type: "static", row: rowCm1 },
      { type: "module", moduleKey: "marketing", rollup: moduleRollups.marketing },
      { type: "static", row: rowCm2 }
    ];

    const rows = [
      rowPaid,
      rowCogs,
      ...taxChildren,
      ...platChildren,
      ...logChildren,
      rowCm1,
      ...mktChildren,
      rowCm2
    ];

    const segments = [
      { id: "cogs", label: "产品货本", pct: (cogsCny / paidCny) * 100, color: "#3b82f6" },
      { id: "tax", label: "国家强制税费", pct: (modTaxCny / paidCny) * 100, color: "#f59e0b" },
      { id: "platform", label: "平台与退损", pct: (modPlatCny / paidCny) * 100, color: "#8b5cf6" },
      { id: "logistics", label: "头尾程履约", pct: (modLogCny / paidCny) * 100, color: "#06b6d4" },
      { id: "marketing", label: "营销与达人", pct: (modMktCny / paidCny) * 100, color: "#ec4899" },
      {
        id: "cm2",
        label: cm2Cny >= 0 ? "我方净利 CM2" : "亏损缺口",
        pct: (cm2Cny / paidCny) * 100,
        color: cm2Cny >= 0 ? "#10b981" : "#ef4444"
      }
    ];

    let verdict = "healthy";
    let verdictTitle = "";
    let verdictAdvice = "";
    if (cm2Pct < 0) {
      verdict = "loss_unit";
      verdictTitle = `🔴 单件净亏损 ${cm2Pct.toFixed(1)}%（每单亏 ¥${Math.abs(cm2Cny).toFixed(2)}）`;
      verdictAdvice =
        breakEvenPaidLocal !== null
          ? `当前成交价低于保本底线！广宣前 CM1 仅 ${cm1Pct.toFixed(1)}%，不足以覆盖 ${(adTacosPct + kolMktPct).toFixed(1)}% 营销费。请展开对应模块调优售价、费率或物流。`
          : `变动税费与营销费率合计已超过 100%，单靠提价无法扭亏，必须先降费率！`;
    } else if (cm2Pct < 10) {
      verdict = "thin_profit";
      verdictTitle = `🟡 净贡献偏薄：CM2 净利率 ${cm2Pct.toFixed(1)}%（单件净赚 ¥${cm2Cny.toFixed(2)}）`;
      verdictAdvice = `可作为冲量引流款或大促防守价，抗退货与汇率波动缓冲较窄（保本最高可承受总广宣率 ${maxAdAndKolPct.toFixed(1)}%）。`;
    } else {
      verdict = "healthy";
      verdictTitle = `🟢 价值链健康：CM2 净利率 ${cm2Pct.toFixed(1)}%（单件净赚 ¥${cm2Cny.toFixed(2)}）`;
      verdictAdvice = `定价倍率 ${pricingMultiple.toFixed(2)}x，履约后 CM1 达 ${cm1Pct.toFixed(1)}%，扣除 ${(adTacosPct + kolMktPct).toFixed(1)}% 营销后仍有稳健净贡献。`;
    }

    return {
      ok: true,
      bizType: "online",
      calcMode,
      localCurrency: localCode,
      thirdCurrency: thirdCode,
      cnyToLocal,
      cnyToThird,
      cogsCny,
      cogsLocal: cogsCny * cnyToLocal,
      cogsThird: cogsCny * cnyToThird,
      cogsPct: (cogsCny / paidCny) * 100,
      paidCny,
      paidLocal,
      paidThird: paidCny * cnyToThird,
      msrpCny,
      msrpLocal,
      msrpThird: msrpCny * cnyToThird,
      netRevExTaxCny,
      cm1Cny,
      cm1Local: cm1Cny * cnyToLocal,
      cm1Third: cm1Cny * cnyToThird,
      cm1Pct,
      cm2Cny,
      cm2Local: cm2Cny * cnyToLocal,
      cm2Third: cm2Cny * cnyToThird,
      cm2Pct,
      cm2OnNetExTaxPct,
      pricingMultiple,
      maxAdAndKolPct,
      breakEvenPaidCny,
      breakEvenPaidLocal,
      breakEvenPaidThird: breakEvenPaidCny !== null ? breakEvenPaidCny * cnyToThird : null,
      verdict,
      verdictTitle,
      verdictAdvice,
      moduleRollups,
      tableBlocks,
      segments,
      rows
    };
  }

  /**
   * Core Offline B2B / KA / Distributor Value-Chain Waterfall & 4-Macro-Module Rollups
   */
  function calculateOfflineValueChain(params, fxEngine, effectiveRates) {
    const localCode = params.localCurrency || "VND";
    const thirdCode = params.thirdCurrency || "USD";
    const cnyToLocal = fxEngine.convertCurrency(1, "CNY", localCode, effectiveRates);
    const cnyToThird = fxEngine.convertCurrency(1, "CNY", thirdCode, effectiveRates);

    if (!(cnyToLocal > 0) || !(cnyToThird > 0)) {
      return { ok: false, code: "BAD_FX", message: "汇率数据异常，请刷新汇率" };
    }

    const cogsCny = Number(params.cogsCny);
    if (!Number.isFinite(cogsCny) || cogsCny <= 0) {
      return { ok: false, code: "MISSING_COST", message: "请输入大于 0 的人民币结算价（或从 SPU 库选择产品）" };
    }

    const calcMode =
      params.calcMode === "forward_sellin" || params.calcMode === "reverse_cm2"
        ? params.calcMode
        : "forward_msrp";

    const incoterm = params.incoterm === "DDP" ? "DDP" : "FOB";
    const targetCm2Pct = clampNum(params.targetCm2Pct, -50, 85, 18);
    const vatPct = clampNum(params.vatPct, 0, 100, 0);
    const vatMode = params.vatMode === "addon" ? "addon" : "inclusive";

    const retailerMarginPct = clampNum(params.retailerMarginPct, 0, 90, 30);
    const subDistMarginPct = clampNum(params.subDistMarginPct, 0, 80, 0);
    const distMarginPct = clampNum(params.distMarginPct, 0, 80, 15);

    const rebateMdfPct = clampNum(params.rebateMdfPct, 0, 80, 4);
    const rmaSparePct = clampNum(params.rmaSparePct, 0, 50, 2);
    const creditTermPct = clampNum(params.creditTermPct, 0, 30, 1);
    const coMktPct = clampNum(params.coMktPct, 0, 80, 3);

    const tariffPct = clampNum(params.tariffPct, 0, 200, 10);
    const firstLegInputCny = clampNum(params.firstLegCny, 0, 100000, 0);
    const fulfillRaw = clampNum(params.fulfillAmount, 0, 1e9, 0);
    const fulfillCurr = params.fulfillCurrency || localCode;
    const fulfillInputCny =
      fulfillCurr === "CNY"
        ? fulfillRaw
        : fxEngine.convertCurrency(fulfillRaw, fulfillCurr, "CNY", effectiveRates);

    const ourFirstLegCny = incoterm === "DDP" ? firstLegInputCny : 0;
    const ourTariffCny = incoterm === "DDP" ? (cogsCny + ourFirstLegCny) * (tariffPct / 100) : 0;
    const ourFulfillCny = incoterm === "DDP" ? fulfillInputCny : 0;
    const totalOurFixedCny = cogsCny + ourFirstLegCny + ourTariffCny + ourFulfillCny;

    const v = vatPct / 100;
    const exVatFactor = vatMode === "inclusive" ? 1 / (1 + v) : 1;
    const mRet = retailerMarginPct / 100;
    const mSub = subDistMarginPct / 100;
    const mDist = distMarginPct / 100;
    const kappa = exVatFactor * (1 - mRet) * (1 - mSub) * (1 - mDist);

    if (!(kappa > 0.01)) {
      return { ok: false, code: "BAD_CHANNEL_MARGIN", message: "渠道各级毛利率设置过高，请检查各级扣率" };
    }

    const betaBeforeMkt = (rebateMdfPct + rmaSparePct + creditTermPct) / 100;
    const betaAll = betaBeforeMkt + coMktPct / 100;

    const breakEvenDenom = 1 - betaAll;
    const breakEvenSellInCny = breakEvenDenom > 0.0001 ? totalOurFixedCny / breakEvenDenom : null;
    const breakEvenMsrpCny = breakEvenSellInCny !== null ? breakEvenSellInCny / kappa : null;

    let msrpCny = 0;
    let sellInCny = 0;

    if (calcMode === "reverse_cm2") {
      const tau = targetCm2Pct / 100;
      const denom = 1 - betaAll - tau;
      if (denom <= 0.0001) {
        return {
          ok: false,
          code: "IMPOSSIBLE_MARGIN",
          message: `渠道返利+售后+账期+共建+目标净利合计已达 ${((betaAll + tau) * 100).toFixed(1)}%（≥100%），请调低返利或目标利润率`
        };
      }
      sellInCny = totalOurFixedCny / denom;
      msrpCny = sellInCny / kappa;
    } else if (calcMode === "forward_sellin") {
      const sellInLocalInput = Number(params.sellInLocal);
      if (!Number.isFinite(sellInLocalInput) || sellInLocalInput <= 0) {
        return { ok: false, code: "BAD_PRICE", message: "请输入大于 0 的我方出货供货价" };
      }
      sellInCny = sellInLocalInput / cnyToLocal;
      msrpCny = sellInCny / kappa;
    } else {
      const msrpLocalInput = Number(params.priceLocal);
      if (!Number.isFinite(msrpLocalInput) || msrpLocalInput <= 0) {
        return { ok: false, code: "BAD_PRICE", message: "请输入大于 0 的线下终端建议零售价 (MSRP)" };
      }
      msrpCny = msrpLocalInput / cnyToLocal;
      sellInCny = msrpCny * kappa;
    }

    // Channel Ladder in CNY
    const retailExVatCny = msrpCny * exVatFactor;
    const retailVatCny = msrpCny - retailExVatCny;

    const retailerBuyCny = retailExVatCny * (1 - mRet);
    const retailerMarginCny = retailExVatCny - retailerBuyCny;

    const subDistBuyCny = retailerBuyCny * (1 - mSub);
    const subDistMarginCny = retailerBuyCny - subDistBuyCny;

    const distMarginCny = subDistBuyCny - sellInCny;
    const totalChannelMarginsCny = retailerMarginCny + subDistMarginCny + distMarginCny;

    // Our B2B Deductions on Sell-in
    const rebateMdfCny = sellInCny * (rebateMdfPct / 100);
    const rmaSpareCny = sellInCny * (rmaSparePct / 100);
    const creditTermCny = sellInCny * (creditTermPct / 100);
    const ourRebateAndRmaCny = rebateMdfCny + rmaSpareCny + creditTermCny;

    const cm1Cny =
      sellInCny -
      cogsCny -
      ourFirstLegCny -
      ourTariffCny -
      ourFulfillCny -
      ourRebateAndRmaCny;
    const cm1OnSellInPct = sellInCny > 0 ? (cm1Cny / sellInCny) * 100 : 0;

    const coMktCny = sellInCny * (coMktPct / 100);
    const cm2Cny = cm1Cny - coMktCny;
    const cm2OnSellInPct = sellInCny > 0 ? (cm2Cny / sellInCny) * 100 : 0;
    const cm2OnMsrpPct = msrpCny > 0 ? (cm2Cny / msrpCny) * 100 : 0;

    const retailMultiple = cogsCny > 0 ? msrpCny / cogsCny : 0;
    const sellInMultiple = cogsCny > 0 ? sellInCny / cogsCny : 0;

    // Build Rows & 4 Macro-Block Rollups (Note: for Offline, pctMsrp shows % of Consumer MSRP across the entire chain, while pctAnchor shows % of Our Sell-in Revenue!)
    const rowMsrp = makeTripleRow(
      {
        id: "msrp",
        label: "① 线下终端零售价 (MSRP)",
        sub: `门店消费者到手价 · 零售总倍率 ${retailMultiple.toFixed(2)}x`,
        sign: "=",
        group: "rev",
        isSubtotal: true
      },
      msrpCny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const rowRetailVat = makeTripleRow(
      {
        id: "retail_vat",
        moduleId: "tax",
        label: `终端零售流转税 (${vatPct}%)`,
        sub: vatMode === "inclusive" ? "门店含税零售价内分离" : "价外另计",
        sign: "-",
        group: "tax"
      },
      retailVatCny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const rowOurTariff = makeTripleRow(
      {
        id: "ddp_tariff",
        moduleId: "tax",
        label: incoterm === "DDP" ? `DDP 进口清关关税 (${tariffPct}%)` : `进口清关关税 (${tariffPct}% · FOB客户自担)`,
        sub: incoterm === "DDP" ? "按 CIF 货值由我方完税承担" : "FOB 离岸交货不计入我方成本",
        sign: "-",
        group: "tax"
      },
      ourTariffCny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const channelMarginChildren = [
      makeTripleRow(
        {
          id: "retailer_margin",
          moduleId: "platform",
          label: `终端门店 / KA 毛利 (${retailerMarginPct}%)`,
          sub: `门店拿货价 ¥${retailerBuyCny.toFixed(2)}`,
          sign: "-",
          group: "channel"
        },
        retailerMarginCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      )
    ];

    if (subDistMarginPct > 0.01) {
      channelMarginChildren.push(
        makeTripleRow(
          {
            id: "subdist_margin",
            moduleId: "platform",
            label: `二批 / 区域分销毛利 (${subDistMarginPct}%)`,
            sub: `二批拿货价 ¥${subDistBuyCny.toFixed(2)}`,
            sign: "-",
            group: "channel"
          },
          subDistMarginCny,
          cnyToLocal,
          cnyToThird,
          sellInCny,
          msrpCny
        )
      );
    }

    if (distMarginPct > 0.01) {
      channelMarginChildren.push(
        makeTripleRow(
          {
            id: "dist_margin",
            moduleId: "platform",
            label: `国家总代 / 一级代理毛利 (${distMarginPct}%)`,
            sub: `总代出货价 ¥${subDistBuyCny.toFixed(2)}`,
            sign: "-",
            group: "channel"
          },
          distMarginCny,
          cnyToLocal,
          cnyToThird,
          sellInCny,
          msrpCny
        )
      );
    }

    const rowSellIn = makeTripleRow(
      {
        id: "sell_in",
        label: `② 我方出货供货价 (Sell-in · ${incoterm})`,
        sub: `我方 B2B 营收基数 (100%) · 出货倍率 ${sellInMultiple.toFixed(2)}x`,
        sign: "=",
        group: "rev",
        isSubtotal: true
      },
      sellInCny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const rowCogs = makeTripleRow(
      {
        id: "cogs",
        label: "📦 产品结算货本 (COGS)",
        sub: `占供货额 ${((cogsCny / sellInCny) * 100).toFixed(1)}%`,
        sign: "-",
        group: "cogs"
      },
      cogsCny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const ourB2bDeductionChildren = [
      makeTripleRow(
        {
          id: "rebate_mdf",
          moduleId: "platform",
          label: `渠道返利与进场条码费 (${rebateMdfPct}%)`,
          sub: "占我方供货额 · 达量返点/KA条码陈列费",
          sign: "-",
          group: "platform"
        },
        rebateMdfCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "rma_credit",
          moduleId: "platform",
          label: `售后备机与账期成本 (${(rmaSparePct + creditTermPct).toFixed(1)}%)`,
          sub: `备机质保 ${rmaSparePct}% + 账期资金占用 ${creditTermPct}%`,
          sign: "-",
          group: "return"
        },
        rmaSpareCny + creditTermCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      )
    ];

    const logChildren = [
      makeTripleRow(
        {
          id: "ddp_first_leg",
          moduleId: "logistics",
          label: incoterm === "DDP" ? "DDP 跨境头程干线费" : "跨境头程干线 (FOB客户自提为0)",
          sub: incoterm === "DDP" ? "我方承担干线海空运费" : "FOB 交货由买方承担",
          sign: "-",
          group: "logistics"
        },
        ourFirstLegCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      ),
      makeTripleRow(
        {
          id: "ddp_fulfill",
          moduleId: "logistics",
          label: incoterm === "DDP" ? "DDP 目的国仓配/送仓费" : "目的国送仓费 (FOB客户自担为0)",
          sub: incoterm === "DDP" ? "本地海外仓操作及 KA 送仓费" : "FOB 交货由买方承担",
          sign: "-",
          group: "logistics"
        },
        ourFulfillCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      )
    ];

    const mktChildren = [
      makeTripleRow(
        {
          id: "co_mkt",
          moduleId: "marketing",
          label: `线下市场共建与促销支持 (${coMktPct}%)`,
          sub: "联合促销 / 导购激励 / 本地物料展会分摊",
          sign: "-",
          group: "mkt"
        },
        coMktCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      )
    ];

    const rowCm1 = makeTripleRow(
      {
        id: "cm1",
        label: "③ 我方一阶毛利 (CM1)",
        sub: `占供货额 ${cm1OnSellInPct.toFixed(1)}% · 占终端零售价 ${((cm1Cny / msrpCny) * 100).toFixed(1)}%`,
        sign: "=",
        group: "cm1",
        isSubtotal: true
      },
      cm1Cny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const rowCm2 = makeTripleRow(
      {
        id: "cm2",
        label: "④ 我方线下经营净利 (CM2)",
        sub: `占供货额 ${cm2OnSellInPct.toFixed(1)}% · 占终端零售价 ${cm2OnMsrpPct.toFixed(1)}%`,
        sign: "=",
        group: "cm2",
        isSubtotal: true,
        isHighlight: true
      },
      cm2Cny,
      cnyToLocal,
      cnyToThird,
      sellInCny,
      msrpCny
    );

    const modTaxTotalCny = retailVatCny + ourTariffCny;
    const modChannelAndRebateCny = totalChannelMarginsCny + ourRebateAndRmaCny;
    const modLogTotalCny = ourFirstLegCny + ourFulfillCny;

    // 4 Macro-Block Rollups for Input Accordion Headers & Collapsible Table
    const moduleRollups = {
      tax: Object.assign(
        makeTripleRow(
          {
            id: "mod_tax",
            label: "🏛️ 国家税费与清关合计",
            sub: incoterm === "DDP" ? `零售税 ${vatPct}% + DDP关税 ${tariffPct}%` : `零售税 ${vatPct}% (FOB关税客户自担)`,
            sign: "-",
            group: "tax"
          },
          modTaxTotalCny,
          cnyToLocal,
          cnyToThird,
          sellInCny,
          msrpCny
        ),
        {
          children: [rowRetailVat, rowOurTariff],
          briefFormula: incoterm === "DDP" ? `零售税${vatPct}% + DDP关税${tariffPct}%` : `零售税${vatPct}% (FOB零关税)`
        }
      ),
      platform: Object.assign(
        makeTripleRow(
          {
            id: "mod_platform",
            label: "🛍️ 渠道各级毛利与返利合计",
            sub: `门店${retailerMarginPct}%${distMarginPct > 0 ? `+总代${distMarginPct}%` : ""}${subDistMarginPct > 0 ? `+二批${subDistMarginPct}%` : ""} + 返利售后${(rebateMdfPct + rmaSparePct + creditTermPct).toFixed(1)}%`,
            sign: "-",
            group: "platform"
          },
          modChannelAndRebateCny,
          cnyToLocal,
          cnyToThird,
          sellInCny,
          msrpCny
        ),
        {
          children: [...channelMarginChildren, ...ourB2bDeductionChildren],
          channelTakeGroup: Object.assign(
            makeTripleRow(
              {
                id: "mod_channel_take",
                label: "🏬 渠道各级代理/门店毛利合计",
                sub: `门店 ${retailerMarginPct}%${subDistMarginPct > 0 ? ` + 二批 ${subDistMarginPct}%` : ""}${distMarginPct > 0 ? ` + 总代 ${distMarginPct}%` : ""}`,
                sign: "-",
                group: "channel"
              },
              totalChannelMarginsCny,
              cnyToLocal,
              cnyToThird,
              sellInCny,
              msrpCny
            ),
            { children: channelMarginChildren }
          ),
          b2bRebateGroup: Object.assign(
            makeTripleRow(
              {
                id: "mod_b2b_rebate",
                label: "🤝 我方渠道返利/售后/账期合计",
                sub: `返利陈列 ${rebateMdfPct}% + 备机账期 ${(rmaSparePct + creditTermPct).toFixed(1)}%`,
                sign: "-",
                group: "platform"
              },
              ourRebateAndRmaCny,
              cnyToLocal,
              cnyToThird,
              sellInCny,
              msrpCny
            ),
            { children: ourB2bDeductionChildren }
          )
        }
      ),
      logistics: Object.assign(
        makeTripleRow(
          {
            id: "mod_logistics",
            label: `🚢 贸易交货与物流履约 (${incoterm})`,
            sub: incoterm === "DDP" ? "DDP 我方承担头程+送仓" : "FOB 深圳/香港交货 · 我方0运费",
            sign: "-",
            group: "logistics"
          },
          modLogTotalCny,
          cnyToLocal,
          cnyToThird,
          sellInCny,
          msrpCny
        ),
        {
          onlyShippingCny: modLogTotalCny,
          children: logChildren
        }
      ),
      marketing: Object.assign(
        makeTripleRow(
          {
            id: "mod_marketing",
            label: "📣 市场共建与推广支持",
            sub: `占供货额 ${coMktPct}%`,
            sign: "-",
            group: "mkt"
          },
          coMktCny,
          cnyToLocal,
          cnyToThird,
          sellInCny,
          msrpCny
        ),
        { children: mktChildren }
      )
    };

    // Exact non-overlapping logistics rollup for table conservation (shipping + local delivery; DDP tariff sits cleanly in DDP tax & customs!)
    const tableLogisticsRollup = Object.assign(
      makeTripleRow(
        {
          id: "mod_logistics_ship",
          label: `🚢 贸易物流与送仓 (${incoterm})`,
          sub: incoterm === "DDP" ? `头程 ¥${ourFirstLegCny.toFixed(1)} + 本地送仓 ¥${ourFulfillCny.toFixed(1)}` : "FOB 买方自提 · 我方运费 ¥0",
          sign: "-",
          group: "logistics"
        },
        modLogTotalCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      ),
      { children: logChildren }
    );

    const tableB2bRebateRollup = moduleRollups.platform.b2bRebateGroup;
    const tableTariffRollup = Object.assign(
      makeTripleRow(
        {
          id: "mod_import_tariff",
          label: incoterm === "DDP" ? `🏛️ DDP 进口清关关税 (${tariffPct}%)` : `🏛️ 进口关税 (${tariffPct}% · FOB买方自担)`,
          sub: incoterm === "DDP" ? "按 CIF 申报货值由我方完税" : "FOB 离岸交货我方关税为 ¥0",
          sign: "-",
          group: "tax"
        },
        ourTariffCny,
        cnyToLocal,
        cnyToThird,
        sellInCny,
        msrpCny
      ),
      { children: [rowOurTariff] }
    );

    // Structured Macro Waterfall Blocks for Offline (100% Non-Overlapping Top-Down Conservation!)
    const tableBlocks = [
      { type: "static", row: rowMsrp },
      {
        type: "module",
        moduleKey: "tax",
        rollup: Object.assign(
          makeTripleRow(
            {
              id: "mod_retail_vat",
              label: `🏛️ 终端零售流转税 (${vatPct}%)`,
              sub: vatMode === "inclusive" ? "零售标牌价内含税分离" : "价外另计",
              sign: "-",
              group: "tax"
            },
            retailVatCny,
            cnyToLocal,
            cnyToThird,
            sellInCny,
            msrpCny
          ),
          { children: [rowRetailVat] }
        )
      },
      {
        type: "module",
        moduleKey: "platform",
        rollup: moduleRollups.platform.channelTakeGroup
      },
      { type: "static", row: rowSellIn },
      { type: "static", row: rowCogs },
      { type: "module", moduleKey: "tax", rollup: tableTariffRollup },
      { type: "module", moduleKey: "platform", rollup: tableB2bRebateRollup },
      { type: "module", moduleKey: "logistics", rollup: tableLogisticsRollup },
      { type: "static", row: rowCm1 },
      { type: "module", moduleKey: "marketing", rollup: moduleRollups.marketing },
      { type: "static", row: rowCm2 }
    ];

    const rows = [
      rowMsrp,
      rowRetailVat,
      ...channelMarginChildren,
      rowSellIn,
      rowCogs,
      rowOurTariff,
      ...ourB2bDeductionChildren,
      ...logChildren,
      rowCm1,
      ...mktChildren,
      rowCm2
    ];

    const segments = [
      { id: "cogs", label: "产品货本", pct: (cogsCny / msrpCny) * 100, color: "#3b82f6" },
      { id: "tax", label: "国家税与关税", pct: (modTaxTotalCny / msrpCny) * 100, color: "#f59e0b" },
      { id: "channel_take", label: "渠道各级毛利", pct: (totalChannelMarginsCny / msrpCny) * 100, color: "#8b5cf6" },
      { id: "logistics", label: `${incoterm}物流履约`, pct: (modLogTotalCny / msrpCny) * 100, color: "#06b6d4" },
      {
        id: "rebate_mkt",
        label: "返利售后+共建",
        pct: ((ourRebateAndRmaCny + coMktCny) / msrpCny) * 100,
        color: "#ec4899"
      },
      {
        id: "cm2",
        label: cm2Cny >= 0 ? "我方净利 CM2" : "我方亏损",
        pct: (cm2Cny / msrpCny) * 100,
        color: cm2Cny >= 0 ? "#10b981" : "#ef4444"
      }
    ];

    let verdict = "healthy";
    let verdictTitle = "";
    let verdictAdvice = "";
    if (cm2OnSellInPct < 0) {
      verdict = "loss_unit";
      verdictTitle = `🔴 供货倒挂亏损：供货净利率 ${cm2OnSellInPct.toFixed(1)}%（每件亏 ¥${Math.abs(cm2Cny).toFixed(2)}）`;
      verdictAdvice = `渠道层层扣点后我方 ${incoterm} 供货价仅 ¥${sellInCny.toFixed(2)}，低于保本供货价${breakEvenSellInCny ? ` ¥${breakEvenSellInCny.toFixed(2)}` : ""}。请展开渠道或税费模块调优终端价、扣率或交货方式！`;
    } else if (cm2OnSellInPct < 12) {
      verdict = "thin_profit";
      verdictTitle = `🟡 供货利润偏薄：供货净利率 ${cm2OnSellInPct.toFixed(1)}%（单件净赚 ¥${cm2Cny.toFixed(2)}）`;
      verdictAdvice = `终端总倍率 ${retailMultiple.toFixed(2)}x，我方供货倍率 ${sellInMultiple.toFixed(2)}x。注意严控年度返利、进场条码费与超长账期侵蚀。`;
    } else {
      verdict = "healthy";
      verdictTitle = `🟢 线下价值链健康：供货净利率 ${cm2OnSellInPct.toFixed(1)}%（单件净赚 ¥${cm2Cny.toFixed(2)}）`;
      verdictAdvice = `${incoterm} 供货价 ¥${sellInCny.toFixed(2)}（出货倍率 ${sellInMultiple.toFixed(2)}x / 终端总倍率 ${retailMultiple.toFixed(2)}x），渠道各级毛利与我方净贡献分配均衡。`;
    }

    return {
      ok: true,
      bizType: "offline",
      calcMode,
      incoterm,
      localCurrency: localCode,
      thirdCurrency: thirdCode,
      cnyToLocal,
      cnyToThird,
      cogsCny,
      cogsLocal: cogsCny * cnyToLocal,
      cogsThird: cogsCny * cnyToThird,
      cogsPct: (cogsCny / sellInCny) * 100,
      msrpCny,
      msrpLocal: msrpCny * cnyToLocal,
      msrpThird: msrpCny * cnyToThird,
      retailExVatCny,
      retailerBuyCny,
      retailerBuyLocal: retailerBuyCny * cnyToLocal,
      retailerBuyThird: retailerBuyCny * cnyToThird,
      subDistBuyCny,
      subDistBuyLocal: subDistBuyCny * cnyToLocal,
      subDistBuyThird: subDistBuyCny * cnyToThird,
      sellInCny,
      sellInLocal: sellInCny * cnyToLocal,
      sellInThird: sellInCny * cnyToThird,
      totalChannelMarginsCny,
      ourRebateAndRmaCny,
      cm1Cny,
      cm1Local: cm1Cny * cnyToLocal,
      cm1Third: cm1Cny * cnyToThird,
      cm1Pct: cm1OnSellInPct,
      cm2Cny,
      cm2Local: cm2Cny * cnyToLocal,
      cm2Third: cm2Cny * cnyToThird,
      cm2Pct: cm2OnSellInPct,
      cm2OnMsrpPct,
      pricingMultiple: retailMultiple,
      sellInMultiple,
      breakEvenSellInCny,
      breakEvenSellInLocal: breakEvenSellInCny !== null ? breakEvenSellInCny * cnyToLocal : null,
      breakEvenSellInThird: breakEvenSellInCny !== null ? breakEvenSellInCny * cnyToThird : null,
      breakEvenMsrpCny,
      breakEvenMsrpLocal: breakEvenMsrpCny !== null ? breakEvenMsrpCny * cnyToLocal : null,
      breakEvenMsrpThird: breakEvenMsrpCny !== null ? breakEvenMsrpCny * cnyToThird : null,
      verdict,
      verdictTitle,
      verdictAdvice,
      moduleRollups,
      tableBlocks,
      segments,
      rows
    };
  }

  function calculateValueChain(params, fxEngine, effectiveRates) {
    if (params && params.bizType === "offline") {
      return calculateOfflineValueChain(params, fxEngine, effectiveRates);
    }
    return calculateOnlineValueChain(params, fxEngine, effectiveRates);
  }

  return {
    VC_CONTINENTS,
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
    calculateOnlineValueChain,
    calculateOfflineValueChain,
    calculateValueChain
  };
});
