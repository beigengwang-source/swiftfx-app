// 极速汇率 (SwiftFX) — KOL/KOC Deal-Desk ROI Engine & Zero-Code Catalog Hot-Update Port
// Supports: SPU/SKU Settlement Lookup, KOL ROI & Break-Even Math, IndexedDB Storage,
//           Smart Header CSV / Native XLSX / JSON Importer, Manual SPU Add, and AES-256-GCM Encrypted Sync Packs

(function (root) {
  const globalReg =
    typeof module === "object" && module.exports
      ? require("./global-countries.js")
      : root.FXGlobalCountries;

  const DEFAULT_PRICE_MARKETS = [
    { code: "VN", name: "越南", flag: "🇻🇳", group: "新兴八国" },
    { code: "MY", name: "马来西亚", flag: "🇲🇾", group: "新兴八国" },
    { code: "ID", name: "印度尼西亚", flag: "🇮🇩", group: "新兴八国" },
    { code: "SG", name: "新加坡", flag: "🇸🇬", group: "新兴八国" },
    { code: "PH", name: "菲律宾", flag: "🇵🇭", group: "新兴八国" },
    { code: "IN", name: "印度(含MRP标)", flag: "🇮🇳", group: "新兴八国" },
    { code: "BR", name: "巴西(含葡语标)", flag: "🇧🇷", group: "新兴八国" },
    { code: "RU", name: "俄罗斯", flag: "🇷🇺", group: "新兴八国" },
    { code: "SEA", name: "东南亚区域共享版", flag: "🌏", group: "区域与通用基准" },
    { code: "CN", name: "中国大陆(内贸)", flag: "🇨🇳", group: "区域与通用基准" },
    { code: "HKTW", name: "中国港澳台", flag: "🇭🇰", group: "区域与通用基准" },
    { code: "GLOBAL", name: "海外通用版", flag: "🌐", group: "区域与通用基准" },
    { code: "US", name: "美国", flag: "🇺🇸", group: "欧美日韩澳中东" },
    { code: "JP", name: "日本", flag: "🇯🇵", group: "欧美日韩澳中东" },
    { code: "DE", name: "德国", flag: "🇩🇪", group: "欧美日韩澳中东" },
    { code: "GB", name: "英国", flag: "🇬🇧", group: "欧美日韩澳中东" },
    { code: "EU", name: "欧盟及其他欧洲", flag: "🇪🇺", group: "欧美日韩澳中东" },
    { code: "CA", name: "加拿大", flag: "🇨🇦", group: "欧美日韩澳中东" },
    { code: "MX", name: "墨西哥", flag: "🇲🇽", group: "欧美日韩澳中东" },
    { code: "AU", name: "澳大利亚/澳新", flag: "🇦🇺", group: "欧美日韩澳中东" },
    { code: "KR", name: "韩国", flag: "🇰🇷", group: "欧美日韩澳中东" },
    { code: "MEA", name: "中东(阿联酋/沙特)", flag: "🕌", group: "欧美日韩澳中东" },
    { code: "TH", name: "泰国", flag: "🇹🇭", group: "欧美日韩澳中东" }
  ];

  const PRICE_MARKET_MAP = Object.fromEntries(DEFAULT_PRICE_MARKETS.map((m) => [m.code, m]));

  function getPriceMarketMeta(code) {
    if (!code) return null;
    if (PRICE_MARKET_MAP[code]) return PRICE_MARKET_MAP[code];
    if (code === "ALL") return { code: "ALL", name: "全库全国家基准", flag: "📊", group: "区域与通用基准" };
    if (code === "PM_BENCH") return { code: "PM_BENCH", name: "产品立项基准价", flag: "⭐", group: "区域与通用基准" };
    if (globalReg && typeof globalReg.getGlobalCountry === "function") {
      const gc = globalReg.getGlobalCountry(code);
      if (gc) return { code: gc.code, name: gc.name, flag: gc.flag, group: "" };
    }
    return { code, name: code, flag: "🌍", group: "" };
  }

  function getCountryPriceFallbackChain(operatingCountryCode) {
    const cc = String(operatingCountryCode || "VN").toUpperCase().trim();
    const chain = [];
    const pushUniq = (m) => {
      if (m && !chain.includes(m)) chain.push(m);
    };

    if (cc === "HK" || cc === "TW" || cc === "MO") {
      pushUniq("HKTW");
      pushUniq("CN");
    } else if (cc === "AE" || cc === "SA" || cc === "QA" || cc === "KW" || cc === "IL" || cc === "EG") {
      pushUniq("MEA");
    } else if (cc === "NZ") {
      pushUniq("AU");
    } else if (PRICE_MARKET_MAP[cc]) {
      pushUniq(cc);
    }

    const seaSet = new Set(["VN", "MY", "ID", "SG", "PH", "TH", "KH", "LA", "MM", "BN"]);
    const euSet = new Set(["DE", "GB", "FR", "IT", "ES", "NL", "PL", "SE", "CH", "AT", "BE", "PT", "CZ", "GR", "NO", "DK", "FI", "IE", "RO", "HU"]);
    const meaSet = new Set(["AE", "SA", "QA", "KW", "IL", "EG", "TR", "ZA", "NG", "KZ"]);

    if (seaSet.has(cc)) pushUniq("SEA");
    if (euSet.has(cc)) pushUniq("EU");
    if (meaSet.has(cc)) pushUniq("MEA");

    pushUniq("GLOBAL");
    pushUniq("ALL");
    return chain;
  }

  function resolveProductCountryPrice(item, operatingCountryCode, requestedSourceMarket) {
    if (!item) return null;
    const opCode = String(operatingCountryCode || "VN").toUpperCase().trim();
    const req = String(requestedSourceMarket || "auto").trim();
    const cPrices = item.cPrices && typeof item.cPrices === "object" ? item.cPrices : {};
    const opMeta = getPriceMarketMeta(opCode);

    const globalPrice = Number(item.medP || item.repPrice || item.price || 0);
    const globalModel = item.defModel || (item.isPM ? "Pro Max" : "标准基准");
    const globalSku = item.repSku || item.id || "";
    const globalMin = Number(item.minP || globalPrice || 0);
    const globalMax = Number(item.maxP || globalPrice || 0);
    const globalCnt = Number(item.count || 1);

    function packBucket(mktCode, bucket, isOverride, isExact) {
      const mMeta = getPriceMarketMeta(mktCode);
      const modelTxt = bucket.m || (bucket.pm ? "Pro Max" : "标准规格");
      return {
        price: Number(bucket.p),
        min: Number(bucket.min ?? bucket.p),
        max: Number(bucket.max ?? bucket.p),
        count: Number(bucket.n || 1),
        sku: bucket.sku || globalSku,
        model: modelTxt,
        isPM: Boolean(bucket.pm),
        requestedSource: req,
        matchedMarketCode: mktCode,
        matchedMarketName: mMeta.name,
        matchedMarketFlag: mMeta.flag,
        operatingCountryCode: opCode,
        operatingCountryName: opMeta.name,
        isOverride,
        isExactCountry: isExact
      };
    }

    if (req && req !== "auto") {
      if (req === "PM_BENCH" && (item.pmBenchmarkPrice || item.price)) {
        const bp = Number(item.pmBenchmarkPrice || item.price);
        return packBucket("PM_BENCH", { p: bp, min: bp, max: bp, n: 1, sku: item.id || "", m: "立项基准", pm: 1 }, true, false);
      }
      if (req === "ALL" && globalPrice > 0) {
        return packBucket("ALL", { p: globalPrice, min: globalMin, max: globalMax, n: globalCnt, sku: globalSku, m: globalModel, pm: item.isPM ? 1 : 0 }, true, false);
      }
      if (cPrices[req] && Number(cPrices[req].p) > 0) {
        return packBucket(req, cPrices[req], req !== opCode, req === opCode);
      }
    }

    const chain = getCountryPriceFallbackChain(opCode);
    const primaryDirectTarget = chain[0];
    for (let i = 0; i < chain.length; i++) {
      const mk = chain[i];
      if (mk === "ALL") {
        if (globalPrice > 0) {
          const out = packBucket("ALL", { p: globalPrice, min: globalMin, max: globalMax, n: globalCnt, sku: globalSku, m: globalModel, pm: item.isPM ? 1 : 0 }, false, false);
          if (req !== "auto") out.fallbackFromUnavailable = req;
          return out;
        }
      } else if (cPrices[mk] && Number(cPrices[mk].p) > 0) {
        const isExact = mk === opCode;
        const out = packBucket(mk, cPrices[mk], false, isExact);
        if (req !== "auto" && req !== mk) out.fallbackFromUnavailable = req;
        return out;
      }
    }

    if (globalPrice > 0) {
      return packBucket("ALL", { p: globalPrice, min: globalMin, max: globalMax, n: globalCnt, sku: globalSku, m: globalModel, pm: item.isPM ? 1 : 0 }, false, false);
    }
    return null;
  }

  const COUNTRY_CHANNEL_PRESETS = [
    { id: "vn_tk", label: "🇻🇳 越南 TikTok", countryCode: "VN", countryName: "越南", currency: "VND", platformFeePct: 22, returnCancelPct: 15, kolAdBoostPct: 10 },
    { id: "vn_sp", label: "🇻🇳 越南 Shopee", countryCode: "VN", countryName: "越南", currency: "VND", platformFeePct: 20, returnCancelPct: 12, kolAdBoostPct: 8 },
    { id: "my_sp", label: "🇲🇾 马来西亚", countryCode: "MY", countryName: "马来", currency: "MYR", platformFeePct: 18, returnCancelPct: 10, kolAdBoostPct: 9 },
    { id: "id_tk", label: "🇮🇩 印度尼西亚", countryCode: "ID", countryName: "印尼", currency: "IDR", platformFeePct: 21, returnCancelPct: 12, kolAdBoostPct: 10 },
    { id: "ph_sp", label: "🇵🇭 菲律宾", countryCode: "PH", countryName: "菲律宾", currency: "PHP", platformFeePct: 19, returnCancelPct: 12, kolAdBoostPct: 10 },
    { id: "sg_sp", label: "🇸🇬 新加坡", countryCode: "SG", countryName: "新加坡", currency: "SGD", platformFeePct: 16, returnCancelPct: 8, kolAdBoostPct: 8 },
    { id: "th_tk", label: "🇹🇭 泰国", countryCode: "TH", countryName: "泰国", currency: "THB", platformFeePct: 20, returnCancelPct: 11, kolAdBoostPct: 10 },
    { id: "in_amz", label: "🇮🇳 印度", countryCode: "IN", countryName: "印度", currency: "INR", platformFeePct: 24, returnCancelPct: 14, kolAdBoostPct: 10 },
    { id: "br_ml", label: "🇧🇷 巴西", countryCode: "BR", countryName: "巴西", currency: "BRL", platformFeePct: 32, returnCancelPct: 12, kolAdBoostPct: 10 },
    { id: "ru_oz", label: "🇷🇺 俄罗斯", countryCode: "RU", countryName: "俄罗斯", currency: "RUB", platformFeePct: 25, returnCancelPct: 12, kolAdBoostPct: 10 },
    { id: "gb_tk", label: "🇬🇧 英国", countryCode: "GB", countryName: "英国", currency: "GBP", platformFeePct: 23, returnCancelPct: 12, kolAdBoostPct: 12 },
    { id: "us_gen", label: "🌐 美元通用", countryCode: "US", countryName: "美国", currency: "USD", platformFeePct: 18, returnCancelPct: 12, kolAdBoostPct: 15 }
  ];

  /**
   * Core KOL / KOC Negotiation Unit Economics, Break-Even & ROI Calculator.
   * Strictly follows E-Commerce ROI Quality Gate:
   *  1. Zero or missing settlement cost is blocked as MISSING_COST (never treated as 0 cost!).
   *  2. Clearly separates Book Sales ROAS (Net GMV / KOL Spend) vs Net Contribution Profit & Profit ROI.
   *  3. Incorporates Cancel/Return rate and Platform Fees before computing break-even units & max counter-offer flat fee.
   */
  function calculateKolDeal(params, fxEngine, effectiveUsdRates) {
    const costCny = Number(params.costCny);
    const targetCurrency = params.targetCurrency || "VND";
    const cnyToLocal = fxEngine.convertCurrency(1, "CNY", targetCurrency, effectiveUsdRates);
    const usdToCny = fxEngine.convertCurrency(1, "USD", "CNY", effectiveUsdRates);

    if (!(costCny > 0)) {
      return {
        ok: false,
        reason: "MISSING_COST",
        message: "当前所选产品缺少有效人民币结算价（按门禁不以 0 成本测算毛利），请在上方手填结算价或切换有价 SKU。"
      };
    }

    if (!(cnyToLocal > 0)) {
      return {
        ok: false,
        reason: "MISSING_FX",
        message: "目标币种汇率无效，请检查汇率设置。"
      };
    }

    const costLocal = costCny * cnyToLocal;

    // Campaign Scene & Creator/Session Multiplier (single_kol | live_session | batch_video)
    const dealScene = params.dealScene || "single_kol";
    const creatorCount = Math.max(1, Math.round(Number(params.creatorCount) || 1));

    // Pre-subsidy Regular / Campaign Benchmark Selling Price (local currency primary)
    const origPriceLocal = Math.max(0, Number(params.priceLocal) || 0);
    const origPriceCny = origPriceLocal / cnyToLocal;

    // Platform Resource & Co-Funded Subsidy Split (Total Subsidy % <-> Local Amount, Brand Share % vs Platform Share %)
    const subsidyMode = params.subsidyMode === "amount" ? "amount" : "pct";
    const brandSubsidySharePct = clamp(
      params.brandSubsidySharePct !== undefined && params.brandSubsidySharePct !== ""
        ? Number(params.brandSubsidySharePct)
        : 50,
      0,
      100
    );
    const platSubsidySharePct = 100 - brandSubsidySharePct;

    let totalSubsidyPct = 0;
    let totalSubsidyUnitLocal = 0;
    if (subsidyMode === "amount") {
      totalSubsidyUnitLocal = clamp(Number(params.totalSubsidyAmountLocal) || 0, 0, origPriceLocal);
      totalSubsidyPct = origPriceLocal > 0 ? (totalSubsidyUnitLocal / origPriceLocal) * 100 : 0;
    } else {
      totalSubsidyPct = clamp(Number(params.totalSubsidyPct) || 0, 0, 95);
      totalSubsidyUnitLocal = origPriceLocal * (totalSubsidyPct / 100);
    }
    const totalSubsidyUnitCny = totalSubsidyUnitLocal / cnyToLocal;

    // Exact 3-way unit conservation: fanPaid + platSubsidyUnit + brandSubsidyUnit === origPrice
    const fanPaidLocal = Math.max(0, origPriceLocal - totalSubsidyUnitLocal);
    const fanPaidCny = fanPaidLocal / cnyToLocal;

    const brandSubsidyUnitLocal = totalSubsidyUnitLocal * (brandSubsidySharePct / 100);
    const brandSubsidyUnitCny = brandSubsidyUnitLocal / cnyToLocal;

    const platSubsidyUnitLocal = totalSubsidyUnitLocal - brandSubsidyUnitLocal;
    const platSubsidyUnitCny = platSubsidyUnitLocal / cnyToLocal;

    // Merchant realized settled revenue base per kept order (Fan Paid + Platform Resource Subsidy = OrigPrice - Brand Subsidy)
    const priceLocal = Math.max(0, origPriceLocal - brandSubsidyUnitLocal);
    const priceCny = priceLocal / cnyToLocal;
    const pricingMultiple = costCny > 0 ? priceCny / costCny : 0;
    const origPricingMultiple = costCny > 0 ? origPriceCny / costCny : 0;
    const brandEffectiveSubPct = origPriceLocal > 0 ? (brandSubsidyUnitLocal / origPriceLocal) * 100 : 0;

    // Deductions
    const platformFeePct = clamp(Number(params.platformFeePct) || 0, 0, 95);
    const returnCancelPct = clamp(Number(params.returnCancelPct) || 0, 0, 95);
    const kolCommissionPct = clamp(Number(params.kolCommissionPct) || 0, 0, 95);
    const shippingLocal = Math.max(0, Number(params.shippingLocal) || 0);
    const shippingCny = shippingLocal / cnyToLocal;

    // KOL / Session Fixed Flat Fee (per creator/session * creatorCount)
    const perCreatorFlatFeeAmount = Math.max(0, Number(params.flatFeeAmount) || 0);
    const flatFeeAmount = perCreatorFlatFeeAmount * creatorCount;
    const flatFeeCurrency = params.flatFeeCurrency || targetCurrency;
    const flatFeeCny = fxEngine.convertCurrency(flatFeeAmount, flatFeeCurrency, "CNY", effectiveUsdRates);
    const flatFeeLocal = flatFeeCny * cnyToLocal;
    const flatFeeUsd = usdToCny > 0 ? flatFeeCny / usdToCny : 0;

    // Free samples cost (per creator/session * creatorCount)
    const perCreatorSampleQty = Math.max(0, Number(params.sampleQty) || 0);
    const sampleQty = perCreatorSampleQty * creatorCount;
    const sampleCostCny = sampleQty * costCny;
    const sampleCostLocal = sampleCostCny * cnyToLocal;

    // Projected Deal Volume & Net GMV
    const netRetentionRatio = 1 - returnCancelPct / 100;
    const estGrossOrders = Math.max(0, Number(params.estGrossOrders) || 0);
    const perCreatorEstOrders = creatorCount > 0 ? estGrossOrders / creatorCount : estGrossOrders;
    const estNetUnits = estGrossOrders * netRetentionRatio;

    const estGrossGmvCny = estGrossOrders * priceCny;
    const estGrossGmvLocal = estGrossGmvCny * cnyToLocal;

    const estNetGmvCny = estNetUnits * priceCny;
    const estNetGmvLocal = estNetGmvCny * cnyToLocal;

    const estOrigNetGmvCny = estNetUnits * origPriceCny;
    const estOrigNetGmvLocal = estOrigNetGmvCny * cnyToLocal;
    const estFanPaidNetGmvCny = estNetUnits * fanPaidCny;
    const estFanPaidNetGmvLocal = estFanPaidNetGmvCny * cnyToLocal;

    // Campaign Total Subsidy Totals (on kept net units)
    const totalSubsidyPoolCny = estNetUnits * totalSubsidyUnitCny;
    const totalSubsidyPoolLocal = estNetUnits * totalSubsidyUnitLocal;
    const totalBrandSubsidyCny = estNetUnits * brandSubsidyUnitCny;
    const totalBrandSubsidyLocal = estNetUnits * brandSubsidyUnitLocal;
    const totalPlatSubsidyCny = estNetUnits * platSubsidyUnitCny;
    const totalPlatSubsidyLocal = estNetUnits * platSubsidyUnitLocal;
    const brandSubOfRevPct = estNetGmvCny > 0 ? (totalBrandSubsidyCny / estNetGmvCny) * 100 : 0;

    // KOL Video / Live Ad-Boost Traffic Budget (Rate % of Settled Net GMV <-> Fixed Absolute Amount)
    const adBoostMode = params.adBoostMode === "amount" ? "amount" : "pct";
    const adBoostCurrency = params.adBoostCurrency || targetCurrency;
    let effectiveAdBoostPct = 0;
    let adBoostCny = 0;
    let adBoostLocal = 0;
    let adBoostUnitCny = 0;

    if (adBoostMode === "amount") {
      const adBoostInput = Math.max(0, Number(params.adBoostAmount) || 0);
      adBoostCny = fxEngine.convertCurrency(adBoostInput, adBoostCurrency, "CNY", effectiveUsdRates);
      adBoostLocal = adBoostCny * cnyToLocal;
      effectiveAdBoostPct = estNetGmvCny > 0 ? (adBoostCny / estNetGmvCny) * 100 : 0;
      adBoostUnitCny = 0;
    } else {
      effectiveAdBoostPct = clamp(Number(params.adBoostPct) || 0, 0, 95);
      adBoostUnitCny = priceCny * (effectiveAdBoostPct / 100);
      adBoostCny = estNetUnits * adBoostUnitCny;
      adBoostLocal = adBoostCny * cnyToLocal;
    }
    const adBoostUnitLocal = adBoostUnitCny * cnyToLocal;

    // Total upfront fixed investment (Flat fee + free samples + fixed promised ad-boost if in 'amount' mode)
    const fixedInvestCny = flatFeeCny + sampleCostCny + (adBoostMode === "amount" ? adBoostCny : 0);
    const fixedInvestLocal = fixedInvestCny * cnyToLocal;

    // Per-Net-Completed-Unit Economics (after Brand-Borne Subsidy, before amortizing fixed upfront investment)
    const platFeeUnitCny = priceCny * (platformFeePct / 100) + shippingCny;
    const platFeeUnitLocal = platFeeUnitCny * cnyToLocal;

    const kolCommUnitCny = priceCny * (kolCommissionPct / 100);
    const kolCommUnitLocal = kolCommUnitCny * cnyToLocal;

    const unitMarginCny = priceCny - platFeeUnitCny - kolCommUnitCny - adBoostUnitCny - costCny;
    const unitMarginLocal = unitMarginCny * cnyToLocal;
    const unitMarginPct = priceCny > 0 ? (unitMarginCny / priceCny) * 100 : 0;
    const isUnitNegative = unitMarginCny <= 0;

    // Minimum unit break-even realized price (and required pre-subsidy price given current brand subsidy share)
    const varPctOnPrice = platformFeePct + kolCommissionPct + (adBoostMode === "amount" ? 0 : effectiveAdBoostPct);
    const keepRatio = 1 - varPctOnPrice / 100;
    const minBreakEvenPriceCny = keepRatio > 0.01 ? (costCny + shippingCny) / keepRatio : null;
    const minBreakEvenPriceLocal = minBreakEvenPriceCny !== null ? minBreakEvenPriceCny * cnyToLocal : null;

    // Exact Max Affordable Brand Subsidy Share % (0..100%) to break even at estGrossOrders!
    let maxBrandSubsidySharePct = null;
    if (totalSubsidyUnitCny > 1e-9 && estNetUnits > 0 && keepRatio > 0.01) {
      const reqRealizedUnitCny = (costCny + shippingCny + fixedInvestCny / estNetUnits) / keepRatio;
      const maxAffordableBrandUnitCny = origPriceCny - reqRealizedUnitCny;
      const rawShare = (maxAffordableBrandUnitCny / totalSubsidyUnitCny) * 100;
      maxBrandSubsidySharePct = clamp(rawShare, -100, 100);
    }

    // Direct profit erosion caused by brand-borne subsidy (compared to 0% brand share / 100% platform-funded)
    const netProfitErodedByBrandSubCny = totalBrandSubsidyCny * Math.max(0, keepRatio);

    // Break-even volume & Break-even Book ROAS
    let breakEvenNetUnits = null;
    let breakEvenGrossUnits = null;
    let breakEvenNetGmvCny = null;
    let breakEvenNetGmvLocal = null;
    let breakEvenBookRoas = null;

    if (!isUnitNegative && netRetentionRatio > 0) {
      if (fixedInvestCny <= 1e-9) {
        breakEvenNetUnits = 0;
        breakEvenGrossUnits = 0;
        breakEvenNetGmvCny = 0;
        breakEvenNetGmvLocal = 0;
        const varMktPct = kolCommissionPct + effectiveAdBoostPct;
        breakEvenBookRoas = varMktPct > 0 ? 100 / varMktPct : 0;
      } else {
        breakEvenNetUnits = Math.ceil(fixedInvestCny / unitMarginCny);
        breakEvenGrossUnits = Math.ceil(breakEvenNetUnits / netRetentionRatio);
        breakEvenNetGmvCny = breakEvenNetUnits * priceCny;
        breakEvenNetGmvLocal = breakEvenNetGmvCny * cnyToLocal;
        const beTotalKolSpendCny = fixedInvestCny + breakEvenNetUnits * (kolCommUnitCny + adBoostUnitCny);
        breakEvenBookRoas = beTotalKolSpendCny > 0 ? breakEvenNetGmvCny / beTotalKolSpendCny : null;
      }
    }

    const totalKolVariableCommCny = estNetUnits * kolCommUnitCny;
    const pureKolDirectCny = flatFeeCny + sampleCostCny + totalKolVariableCommCny;
    const totalKolSpendCny = fixedInvestCny + estNetUnits * (kolCommUnitCny + adBoostUnitCny);
    const totalKolSpendLocal = totalKolSpendCny * cnyToLocal;

    // All-In Marketing + Brand Subsidy Total Spend
    const totalAllInSpendCny = totalKolSpendCny + totalBrandSubsidyCny;
    const totalAllInSpendLocal = totalAllInSpendCny * cnyToLocal;
    const estAllInRoas = totalAllInSpendCny > 0 ? estOrigNetGmvCny / totalAllInSpendCny : null;

    // Book Sales ROAS (Settled Net Sales / Total KOL + Ad-Boost Spend) vs Net Contribution Profit
    const estBookRoas = totalKolSpendCny > 0 ? estNetGmvCny / totalKolSpendCny : null;
    const estGrossBookRoas = totalKolSpendCny > 0 ? estGrossGmvCny / totalKolSpendCny : null;
    const pureKolRoas = pureKolDirectCny > 0 ? estNetGmvCny / pureKolDirectCny : null;

    const estNetProfitCny = estNetUnits * unitMarginCny - fixedInvestCny;
    const estNetProfitLocal = estNetProfitCny * cnyToLocal;
    const estNetProfitMarginPct = estNetGmvCny > 0 ? (estNetProfitCny / estNetGmvCny) * 100 : 0;
    const estProfitRoiPct = totalKolSpendCny > 0 ? (estNetProfitCny / totalKolSpendCny) * 100 : null;

    // Counter-offer ceiling: max flat fee we can afford at estGrossOrders to break even
    const fixedNonFlatCny = sampleCostCny + (adBoostMode === "amount" ? adBoostCny : 0);
    const maxFlatFeeCny = isUnitNegative ? 0 : Math.max(0, estNetUnits * unitMarginCny - fixedNonFlatCny);
    const maxFlatFeeLocal = maxFlatFeeCny * cnyToLocal;
    const maxFlatFeeUsd = usdToCny > 0 ? maxFlatFeeCny / usdToCny : 0;

    const subNote =
      totalBrandSubsidyCny > 0
        ? `（已扣我方共担补贴 ¥${totalBrandSubsidyCny.toFixed(0)}，占总补贴 ${brandSubsidySharePct.toFixed(0)}%）`
        : totalPlatSubsidyCny > 0
        ? `（平台全额补贴 ¥${totalPlatSubsidyCny.toFixed(0)}，我方 0 承担）`
        : "";

    // Traffic-light verdict & action guidance
    let verdict = "healthy";
    let verdictTitle = "🟢 测算盈利 · 可推进签约";
    let verdictAdvice = "";

    if (origPriceLocal <= 0) {
      verdict = "pending";
      verdictTitle = "⚪ 请输入当地标价与合作条件";
      verdictAdvice = "填写产品售价、补贴分摊及达人报价后，将自动计算扣补贴后保本销量与预计净利。";
    } else if (isUnitNegative) {
      verdict = "loss_unit";
      verdictTitle = "🔴 单件毛利倒挂 · 禁止签约（卖得越多亏得越多）";
      const subShareTip =
        maxBrandSubsidySharePct !== null && maxBrandSubsidySharePct >= 0
          ? `或将我方补贴承担占比压至 ≤ ${maxBrandSubsidySharePct.toFixed(1)}%（争取平台承担 ≥ ${(100 - maxBrandSubsidySharePct).toFixed(1)}%）。`
          : `我方含补实收底线须 ≥ ${fxEngine.formatRateNumber(minBreakEvenPriceLocal)} ${targetCurrency}（¥${minBreakEvenPriceCny ? minBreakEvenPriceCny.toFixed(2) : "--"}）。`;
      verdictAdvice = `扣我方补贴(${brandEffectiveSubPct.toFixed(1)}%)、平台费(${platformFeePct}%)、佣金(${kolCommissionPct}%)${adBoostMode === "pct" && effectiveAdBoostPct > 0 ? `与投流(${effectiveAdBoostPct.toFixed(1)}%)` : ""}后单件倒挂！${subShareTip}`;
    } else if (estNetProfitCny < 0) {
      verdict = "loss_volume";
      verdictTitle = "🔴 预计销量不足以覆盖补贴、坑位与投流 · 建议重谈资源";
      const subCeilTip =
        totalSubsidyUnitCny > 0 && maxBrandSubsidySharePct !== null && maxBrandSubsidySharePct >= 0
          ? `，或谈平台资源将我方补贴承担比从 ${brandSubsidySharePct.toFixed(0)}% 降至 ≤ ${maxBrandSubsidySharePct.toFixed(1)}%`
          : "";
      verdictAdvice = `按预估 ${estGrossOrders} 单（扣退净成 ${estNetUnits.toFixed(1)} 单）${subNote}将净亏 ¥${Math.abs(estNetProfitCny).toFixed(0)}；保本需 ≥ ${breakEvenGrossUnits} 单，或将总坑位砍至 ≤ ${fxEngine.formatRateNumber(maxFlatFeeLocal)} ${targetCurrency}${subCeilTip}。`;
    } else if (estNetProfitMarginPct < 10) {
      verdict = "tight";
      verdictTitle = "🟡 微利紧绷（净利率 < 10%）· 建议谈高平台补贴或加保量";
      verdictAdvice = `预计微赚 ¥${estNetProfitCny.toFixed(0)}（净利率 ${estNetProfitMarginPct.toFixed(1)}%）${subNote}；抗退货波动较弱，建议争取更高平台资源补贴占比、压降坑位或约定 ≥ ${breakEvenGrossUnits} 单保量条款。`;
    } else {
      verdict = "healthy";
      verdictTitle = "🟢 测算健康盈利 · 具备安全垫";
      verdictAdvice = `下单 ≥ ${breakEvenGrossUnits} 件即保本（保本净销 ROAS ${breakEvenBookRoas !== null ? breakEvenBookRoas.toFixed(2) + "x" : "首单即赚"}），预估 ${estGrossOrders} 单${subNote}可净赚 ¥${estNetProfitCny.toFixed(0)}（净利率 ${estNetProfitMarginPct.toFixed(1)}%）。`;
    }

    return {
      ok: true,
      dealScene,
      creatorCount,
      perCreatorFlatFeeAmount,
      perCreatorSampleQty,
      perCreatorEstOrders,
      targetCurrency,
      cnyToLocal,
      costCny,
      costLocal,
      origPriceLocal,
      origPriceCny,
      origPricingMultiple,
      subsidyMode,
      totalSubsidyPct,
      totalSubsidyUnitLocal,
      totalSubsidyUnitCny,
      brandSubsidySharePct,
      platSubsidySharePct,
      fanPaidLocal,
      fanPaidCny,
      brandSubsidyUnitLocal,
      brandSubsidyUnitCny,
      platSubsidyUnitLocal,
      platSubsidyUnitCny,
      brandEffectiveSubPct,
      brandSubOfRevPct,
      totalSubsidyPoolCny,
      totalSubsidyPoolLocal,
      totalBrandSubsidyCny,
      totalBrandSubsidyLocal,
      totalPlatSubsidyCny,
      totalPlatSubsidyLocal,
      maxBrandSubsidySharePct,
      netProfitErodedByBrandSubCny,
      priceCny,
      priceLocal,
      pricingMultiple,
      platformFeePct,
      returnCancelPct,
      kolCommissionPct,
      adBoostMode,
      adBoostCurrency,
      adBoostPct: effectiveAdBoostPct,
      adBoostCny,
      adBoostLocal,
      adBoostUnitCny,
      adBoostUnitLocal,
      flatFeeAmount,
      flatFeeCurrency,
      flatFeeCny,
      flatFeeLocal,
      flatFeeUsd,
      sampleQty,
      sampleCostCny,
      sampleCostLocal,
      fixedInvestCny,
      fixedInvestLocal,
      platFeeUnitCny,
      platFeeUnitLocal,
      kolCommUnitCny,
      kolCommUnitLocal,
      unitMarginCny,
      unitMarginLocal,
      unitMarginPct,
      isUnitNegative,
      minBreakEvenPriceCny,
      minBreakEvenPriceLocal,
      breakEvenNetUnits,
      breakEvenGrossUnits,
      breakEvenNetGmvCny,
      breakEvenNetGmvLocal,
      breakEvenBookRoas,
      estGrossOrders,
      estNetUnits,
      estGrossGmvCny,
      estGrossGmvLocal,
      estNetGmvCny,
      estNetGmvLocal,
      estOrigNetGmvCny,
      estOrigNetGmvLocal,
      estFanPaidNetGmvCny,
      estFanPaidNetGmvLocal,
      pureKolDirectCny,
      pureKolRoas,
      totalKolSpendCny,
      totalKolSpendLocal,
      totalAllInSpendCny,
      totalAllInSpendLocal,
      estAllInRoas,
      estBookRoas,
      estGrossBookRoas,
      estNetProfitCny,
      estNetProfitLocal,
      estNetProfitMarginPct,
      estProfitRoiPct,
      maxFlatFeeCny,
      maxFlatFeeLocal,
      maxFlatFeeUsd,
      verdict,
      verdictTitle,
      verdictAdvice
    };
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  /**
   * Strict Desensitized Mode (Option 2 — Key B: Frontline BD / KOL Negotiator)
   * Zero settlement price, zero unit/total gross profit, zero margin %, zero break-even units,
   * zero max flat-fee counter-offer ceiling, and zero sample-cost leakage.
   * Only outputs:
   *   1. Feasibility Traffic-Light Verdict (Green / Yellow / Red)
   *   2. Estimated Book Net Sales ROAS vs Required Target ROAS Line (rounded to 0.1x step)
   *   3. Public volume & Net GMV / Direct KOL Fee breakdown
   */
  function calculateKolDealLite(params, fxEngine, effectiveUsdRates) {
    const guardCostCny = Number(params.guardRefCny);
    const targetCurrency = params.targetCurrency || "VND";
    const cnyToLocal = fxEngine.convertCurrency(1, "CNY", targetCurrency, effectiveUsdRates);

    if (!(guardCostCny > 0)) {
      return {
        ok: false,
        mode: "lite",
        reason: "MISSING_REF",
        message: "该产品暂未配置公司 ROI 核算基准，请联系管理员更新产品库后再测算。"
      };
    }

    if (!(cnyToLocal > 0)) {
      return {
        ok: false,
        mode: "lite",
        reason: "MISSING_FX",
        message: "目标币种汇率无效，请检查汇率设置。"
      };
    }

    const dealScene = params.dealScene || "single_kol";
    const creatorCount = Math.max(1, Math.round(Number(params.creatorCount) || 1));

    const origPriceLocal = Math.max(0, Number(params.priceLocal) || 0);
    const origPriceCny = origPriceLocal / cnyToLocal;

    const subsidyMode = params.subsidyMode === "amount" ? "amount" : "pct";
    const brandSubsidySharePct = clamp(
      params.brandSubsidySharePct !== undefined && params.brandSubsidySharePct !== ""
        ? Number(params.brandSubsidySharePct)
        : 50,
      0,
      100
    );
    const platSubsidySharePct = 100 - brandSubsidySharePct;

    let totalSubsidyPct = 0;
    let totalSubsidyUnitLocal = 0;
    if (subsidyMode === "amount") {
      totalSubsidyUnitLocal = clamp(Number(params.totalSubsidyAmountLocal) || 0, 0, origPriceLocal);
      totalSubsidyPct = origPriceLocal > 0 ? (totalSubsidyUnitLocal / origPriceLocal) * 100 : 0;
    } else {
      totalSubsidyPct = clamp(Number(params.totalSubsidyPct) || 0, 0, 95);
      totalSubsidyUnitLocal = origPriceLocal * (totalSubsidyPct / 100);
    }
    const totalSubsidyUnitCny = totalSubsidyUnitLocal / cnyToLocal;

    const fanPaidLocal = Math.max(0, origPriceLocal - totalSubsidyUnitLocal);
    const fanPaidCny = fanPaidLocal / cnyToLocal;
    const brandSubsidyUnitLocal = totalSubsidyUnitLocal * (brandSubsidySharePct / 100);
    const brandSubsidyUnitCny = brandSubsidyUnitLocal / cnyToLocal;
    const platSubsidyUnitLocal = totalSubsidyUnitLocal - brandSubsidyUnitLocal;
    const platSubsidyUnitCny = platSubsidyUnitLocal / cnyToLocal;

    // Settled revenue per unit after brand-borne subsidy
    const priceLocal = Math.max(0, origPriceLocal - brandSubsidyUnitLocal);
    const priceCny = priceLocal / cnyToLocal;
    const brandEffectiveSubPct = origPriceLocal > 0 ? (brandSubsidyUnitLocal / origPriceLocal) * 100 : 0;

    const platformFeePct = clamp(Number(params.platformFeePct) || 0, 0, 95);
    const returnCancelPct = clamp(Number(params.returnCancelPct) || 0, 0, 95);
    const kolCommissionPct = clamp(Number(params.kolCommissionPct) || 0, 0, 95);

    const perCreatorFlatFeeAmount = Math.max(0, Number(params.flatFeeAmount) || 0);
    const flatFeeAmount = perCreatorFlatFeeAmount * creatorCount;
    const flatFeeCurrency = params.flatFeeCurrency || targetCurrency;
    const flatFeeCny = fxEngine.convertCurrency(flatFeeAmount, flatFeeCurrency, "CNY", effectiveUsdRates);
    const flatFeeLocal = flatFeeCny * cnyToLocal;

    const perCreatorSampleQty = Math.max(0, Number(params.sampleQty) || 0);
    const sampleQty = perCreatorSampleQty * creatorCount;
    const estGrossOrders = Math.max(0, Number(params.estGrossOrders) || 0);
    const perCreatorEstOrders = creatorCount > 0 ? estGrossOrders / creatorCount : estGrossOrders;
    const netRetentionRatio = 1 - returnCancelPct / 100;
    const estNetUnits = estGrossOrders * netRetentionRatio;

    const estNetGmvCny = estNetUnits * priceCny;
    const estNetGmvLocal = estNetGmvCny * cnyToLocal;
    const estFanPaidNetGmvCny = estNetUnits * fanPaidCny;
    const estFanPaidNetGmvLocal = estFanPaidNetGmvCny * cnyToLocal;

    const totalSubsidyPoolCny = estNetUnits * totalSubsidyUnitCny;
    const totalSubsidyPoolLocal = estNetUnits * totalSubsidyUnitLocal;
    const totalBrandSubsidyCny = estNetUnits * brandSubsidyUnitCny;
    const totalBrandSubsidyLocal = estNetUnits * brandSubsidyUnitLocal;
    const totalPlatSubsidyCny = estNetUnits * platSubsidyUnitCny;
    const totalPlatSubsidyLocal = estNetUnits * platSubsidyUnitLocal;
    const brandSubOfRevPct = estNetGmvCny > 0 ? (totalBrandSubsidyCny / estNetGmvCny) * 100 : 0;

    // KOL Video Ad-Boost / Spark Ads Traffic Budget
    const adBoostMode = params.adBoostMode === "amount" ? "amount" : "pct";
    const adBoostCurrency = params.adBoostCurrency || targetCurrency;
    let effectiveAdBoostPct = 0;
    let adBoostCny = 0;
    let adBoostLocal = 0;
    let adBoostUnitCny = 0;

    if (adBoostMode === "amount") {
      const adBoostInput = Math.max(0, Number(params.adBoostAmount) || 0);
      adBoostCny = fxEngine.convertCurrency(adBoostInput, adBoostCurrency, "CNY", effectiveUsdRates);
      adBoostLocal = adBoostCny * cnyToLocal;
      effectiveAdBoostPct = estNetGmvCny > 0 ? (adBoostCny / estNetGmvCny) * 100 : 0;
      adBoostUnitCny = 0;
    } else {
      effectiveAdBoostPct = clamp(Number(params.adBoostPct) || 0, 0, 95);
      adBoostUnitCny = priceCny * (effectiveAdBoostPct / 100);
      adBoostCny = estNetUnits * adBoostUnitCny;
      adBoostLocal = adBoostCny * cnyToLocal;
    }

    // Publicly displayed direct KOL + Ad-Boost spend (Flat Fee + Commission + Ad-Boost ONLY — NEVER includes sample*cost!)
    const kolCommUnitCny = priceCny * (kolCommissionPct / 100);
    const kolOnlySpendCny = flatFeeCny + estNetUnits * kolCommUnitCny;
    const directKolSpendCny = kolOnlySpendCny + adBoostCny;
    const directKolSpendLocal = directKolSpendCny * cnyToLocal;

    const estBookRoas = directKolSpendCny > 0 ? estNetGmvCny / directKolSpendCny : null;

    // Internal guarded profitability & required ROAS threshold calculation (incorporates brand-borne subsidy erosion!)
    const platFeeUnitCny = priceCny * (platformFeePct / 100);
    const unitContribBeforeKol = priceCny - platFeeUnitCny - guardCostCny;
    const unitContribAfterComm = unitContribBeforeKol - kolCommUnitCny - adBoostUnitCny;
    const internalSampleBurden = sampleQty * guardCostCny;
    const internalNetSurplus =
      estNetUnits * unitContribAfterComm -
      flatFeeCny -
      (adBoostMode === "amount" ? adBoostCny : 0) -
      internalSampleBurden;
    const internalSurplusRatio = estNetGmvCny > 0 ? internalNetSurplus / estNetGmvCny : -1;

    // Required Book ROAS threshold (step-quantized to 0.1x with safety floor so cost cannot be reverse-engineered)
    let requiredBookRoas = null;
    if (priceCny > 0 && unitContribBeforeKol > priceCny * 0.06) {
      const maxAllowableKolRatio = Math.max(0.05, (unitContribBeforeKol / priceCny) - 0.08);
      const rawReqRoas = 1 / maxAllowableKolRatio;
      requiredBookRoas = Math.max(1.6, Math.ceil(rawReqRoas * 10) / 10);
    }

    let verdict = "healthy";
    let verdictTitle = "🟢 符合公司补贴与 ROI 标准 · 可推进合作";
    let verdictAdvice = "当前补贴分摊、达人报价与配套投流条件下的综合净销 ROAS 高于公司达标门槛，可按流程推进合作。";

    if (origPriceLocal <= 0) {
      verdict = "pending";
      verdictTitle = "⚪ 请输入产品标价与合作条件";
      verdictAdvice = "填写产品标价、补贴分摊比例、达人报价及预估单量后，系统将自动判定是否符合公司 ROI 标准。";
    } else if (unitContribAfterComm <= 0 || requiredBookRoas === null) {
      verdict = "loss_unit";
      verdictTitle = "🔴 未达公司补贴分摊与佣金底线 · 禁止签约";
      verdictAdvice = "当前我方承担补贴比例偏高或粉丝实付价过低，叠加佣金与投流后无法满足公司 ROI 底线，请提高平台资源补贴占比或下调总补贴/佣金。";
    } else if (internalNetSurplus < 0 || (estBookRoas !== null && estBookRoas < requiredBookRoas * 0.92)) {
      verdict = "loss_volume";
      verdictTitle = "🔴 未达公司 ROI 达标线 · 禁止按此条件签约";
      verdictAdvice = "扣除我方共担补贴后，当前预估综合净销 ROAS 低于公司达标门槛，请争取更高平台资源出资比、压低坑位/投流或提高保量目标。";
    } else if (internalSurplusRatio < 0.08 || (estBookRoas !== null && estBookRoas < requiredBookRoas)) {
      verdict = "tight";
      verdictTitle = "🟡 处于补贴与 ROI 临界区间 · 建议争取平台加补或加保量";
      verdictAdvice = "当前我方补贴承担比例与投流条件贴近公司 ROI 临界门槛，建议向平台争取更高补贴分摊或增加达人场次保量约定。";
    }

    return {
      ok: true,
      mode: "lite",
      dealScene,
      creatorCount,
      perCreatorFlatFeeAmount,
      perCreatorSampleQty,
      perCreatorEstOrders,
      targetCurrency,
      cnyToLocal,
      origPriceLocal,
      origPriceCny,
      subsidyMode,
      totalSubsidyPct,
      totalSubsidyUnitLocal,
      totalSubsidyUnitCny,
      brandSubsidySharePct,
      platSubsidySharePct,
      fanPaidLocal,
      fanPaidCny,
      brandSubsidyUnitLocal,
      brandSubsidyUnitCny,
      platSubsidyUnitLocal,
      platSubsidyUnitCny,
      brandEffectiveSubPct,
      brandSubOfRevPct,
      totalSubsidyPoolCny,
      totalSubsidyPoolLocal,
      totalBrandSubsidyCny,
      totalBrandSubsidyLocal,
      totalPlatSubsidyCny,
      totalPlatSubsidyLocal,
      priceLocal,
      priceCny,
      platformFeePct,
      returnCancelPct,
      kolCommissionPct,
      adBoostMode,
      adBoostCurrency,
      adBoostPct: effectiveAdBoostPct,
      adBoostCny,
      adBoostLocal,
      flatFeeAmount,
      flatFeeCurrency,
      flatFeeCny,
      flatFeeLocal,
      sampleQty,
      estGrossOrders,
      estNetUnits,
      estNetGmvCny,
      estNetGmvLocal,
      estFanPaidNetGmvCny,
      estFanPaidNetGmvLocal,
      kolOnlySpendCny,
      directKolSpendCny,
      directKolSpendLocal,
      estBookRoas,
      requiredBookRoas,
      verdict,
      verdictTitle,
      verdictAdvice
    };
  }

  /**
   * Build cryptographically sanitized Lite Catalog for Key B (Frontline BD).
   * Strips all exact prices/ranges and stores only step-quantized safety-padded guardRef.
   */
  function buildLiteGuardedCatalog(fullCatalog) {
    function quantizeGuard(p) {
      if (!(p > 0)) return null;
      return Math.max(15, Math.ceil((Number(p) * 1.08) / 5) * 5);
    }

    const litePm = (fullCatalog.pmSeries || []).map((pm) => ({
      id: pm.id,
      name: pm.name,
      cat: pm.cat,
      spec: String(pm.spec || "").replace(/[¥￥]\s*\d+(\.\d+)?/g, "").replace(/\s*\/\s*$/, "").trim() || pm.cat,
      guardRef: quantizeGuard(pm.price),
      cnTier: pm.cnTier || 0,
      cTiers: pm.cTiers || {}
    }));

    const liteSpus = (fullCatalog.spuList || []).map((s) => {
      const entry = {
        idx: s.idx,
        name: s.name,
        cat: s.cat,
        count: s.count,
        repSku: s.repSku,
        guardRef: quantizeGuard(s.medP || s.repPrice)
      };
      if (s.cnTier) entry.cnTier = s.cnTier;
      if (s.cTiers) entry.cTiers = s.cTiers;
      return entry;
    });

    const liteSkus = (fullCatalog.skus || []).map(([sku, name, sIdx, price]) => [
      sku,
      name,
      sIdx,
      quantizeGuard(price)
    ]);

    return {
      schema: "swiftfx-product-pack-v1",
      accessRole: "lite",
      version: fullCatalog.version || formatTodayVersion(),
      exportedAt: fullCatalog.exportedAt || new Date().toISOString(),
      rankedCountries: fullCatalog.rankedCountries || [],
      stats: {
        pmConfirmedCount: litePm.length,
        spuCount: liteSpus.length,
        skuCount: liteSkus.length,
        pricedSkuCount: liteSkus.filter((s) => s[3] !== null && s[3] > 0).length
      },
      pmSeries: litePm,
      spuList: liteSpus,
      skus: liteSkus
    };
  }

  // =========================================================================
  // Smart CSV / Native XLSX / JSON / AES-256-GCM Catalog Hot-Update Engine
  // =========================================================================

  function inferProductCategory(name, series) {
    const txt = `${series || ""} ${name || ""}`;
    if (/手机壳|支架壳|保护壳|磁吸壳|硬壳|皮套/.test(txt) && !/保护膜.*匹配.*壳|贴膜.*配壳/.test(txt)) return "手机壳";
    if (/保护膜|钢化膜|镜头膜|贴膜|防窥膜|高清膜/.test(txt)) return "保护膜";
    if (/风扇|挂脖|冷敷|暖颈|穿戴空调/i.test(txt)) return "风扇与穿戴";
    if (/充电|电源|数据线|车充|车载|支架|移动电源/.test(txt)) return "充电与车载";
    return "其他配件";
  }

  /**
   * RFC-4180 compliant CSV parser (handles BOM, quoted commas/newlines, tab or comma delimiter)
   */
  function parseCsvRows(text) {
    const clean = String(text || "").replace(/^\uFEFF/, "");
    const firstLine = clean.split(/\r?\n/)[0] || "";
    const delimiter = firstLine.split("\t").length > firstLine.split(",").length ? "\t" : ",";

    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      if (inQuotes) {
        if (ch === '"') {
          if (clean[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          row.push(field.trim());
          field = "";
        } else if (ch === "\r") {
          // skip
        } else if (ch === "\n") {
          row.push(field.trim());
          if (row.some((cell) => cell !== "")) rows.push(row);
          row = [];
          field = "";
        } else {
          field += ch;
        }
      }
    }
    if (field !== "" || row.length > 0) {
      row.push(field.trim());
      if (row.some((cell) => cell !== "")) rows.push(row);
    }
    return rows;
  }

  /**
   * Zero-dependency native .xlsx first-sheet parser using browser built-in DecompressionStream('deflate-raw')
   */
  async function parseXlsxBuffer(arrayBuffer) {
    const bytes = new Uint8Array(arrayBuffer);
    const view = new DataView(arrayBuffer);
    const entries = {};

    // Locate End of Central Directory (EOCD)
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }
    if (eocdOffset < 0) throw new Error("无效的 Excel (.xlsx) ZIP 结构");

    const cdCount = view.getUint16(eocdOffset + 10, true);
    let cdOffset = view.getUint32(eocdOffset + 16, true);
    const decoder = new TextDecoder("utf-8");

    for (let idx = 0; idx < cdCount; idx++) {
      if (view.getUint32(cdOffset, true) !== 0x02014b50) break;
      const method = view.getUint16(cdOffset + 10, true);
      const compSize = view.getUint32(cdOffset + 20, true);
      const nameLen = view.getUint16(cdOffset + 28, true);
      const extraLen = view.getUint16(cdOffset + 30, true);
      const commentLen = view.getUint16(cdOffset + 32, true);
      const localHeaderOffset = view.getUint32(cdOffset + 42, true);
      const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));

      entries[fileName] = { method, compSize, localHeaderOffset };
      cdOffset += 46 + nameLen + extraLen + commentLen;
    }

    async function extractEntryText(fileName) {
      const info = entries[fileName];
      if (!info) return null;
      const lh = info.localHeaderOffset;
      const nLen = view.getUint16(lh + 26, true);
      const eLen = view.getUint16(lh + 28, true);
      const dataStart = lh + 30 + nLen + eLen;
      const slice = bytes.subarray(dataStart, dataStart + info.compSize);

      if (info.method === 0) {
        return decoder.decode(slice);
      }
      if (info.method === 8 && typeof DecompressionStream !== "undefined") {
        const ds = new DecompressionStream("deflate-raw");
        const writer = ds.writable.getWriter();
        writer.write(slice);
        writer.close();
        const resp = new Response(ds.readable);
        const ab = await resp.arrayBuffer();
        return decoder.decode(new Uint8Array(ab));
      }
      throw new Error("当前环境不支持直接解压该 XLSX，请另存为 CSV 导入");
    }

    // Parse sharedStrings.xml if present
    const sharedStrings = [];
    const ssXml = await extractEntryText("xl/sharedStrings.xml");
    if (ssXml) {
      const doc = new DOMParser().parseFromString(ssXml, "application/xml");
      const siNodes = doc.getElementsByTagName("si");
      for (let i = 0; i < siNodes.length; i++) {
        const tNodes = siNodes[i].getElementsByTagName("t");
        let combined = "";
        for (let j = 0; j < tNodes.length; j++) combined += tNodes[j].textContent || "";
        sharedStrings.push(combined);
      }
    }

    // Find target sheet (prefer sheet containing 结算价 or first sheet1.xml)
    const sheetNames = Object.keys(entries)
      .filter((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k))
      .sort();
    if (sheetNames.length === 0) throw new Error("未在 XLSX 中找到工作表");

    // Pick sheet with recognized headers
    for (const sName of sheetNames) {
      const sheetXml = await extractEntryText(sName);
      if (!sheetXml) continue;
      const doc = new DOMParser().parseFromString(sheetXml, "application/xml");
      const rowNodes = doc.getElementsByTagName("row");
      const rows = [];
      for (let r = 0; r < rowNodes.length; r++) {
        const cNodes = rowNodes[r].getElementsByTagName("c");
        const rowArr = [];
        for (let c = 0; c < cNodes.length; c++) {
          const cell = cNodes[c];
          const ref = cell.getAttribute("r") || "";
          const colLetters = ref.replace(/\d+/g, "");
          let colIdx = 0;
          for (let k = 0; k < colLetters.length; k++) {
            colIdx = colIdx * 26 + (colLetters.charCodeAt(k) - 64);
          }
          colIdx = Math.max(0, colIdx - 1);

          const type = cell.getAttribute("t");
          let val = "";
          if (type === "s") {
            const vNode = cell.getElementsByTagName("v")[0];
            const sIdx = vNode ? parseInt(vNode.textContent || "0", 10) : -1;
            val = sharedStrings[sIdx] ?? "";
          } else if (type === "inlineStr") {
            const tNode = cell.getElementsByTagName("t")[0];
            val = tNode ? tNode.textContent || "" : "";
          } else {
            const vNode = cell.getElementsByTagName("v")[0];
            val = vNode ? vNode.textContent || "" : "";
          }
          while (rowArr.length <= colIdx) rowArr.push("");
          rowArr[colIdx] = String(val).trim();
        }
        if (rowArr.some((x) => x !== "")) rows.push(rowArr);
      }
      if (rows.length >= 2 && detectHeaderIndices(rows[0]).hasValidPriceCol) {
        return rows;
      }
      if (sName === sheetNames[sheetNames.length - 1]) {
        return rows;
      }
    }
    return [];
  }

  /**
   * Header-name matching (never hardcoded column positions — obeys ROI Quality Gate Rule 2!)
   */
  function detectHeaderIndices(headerRow) {
    const norm = headerRow.map((h) => String(h || "").trim().toLowerCase());

    function findCol(patterns) {
      for (const p of patterns) {
        const idx = norm.findIndex((h) => p.test(h));
        if (idx >= 0) return idx;
      }
      return -1;
    }

    const priceIdx = findCol([
      /v3结算价/,
      /人民币结算价/,
      /产品成本\(结算价\)/,
      /销售结算价/,
      /^结算价/,
      /结算单价/,
      /结算成本/,
      /供货价/,
      /成本单价/,
      /price_cny|cost_cny|settlement/
    ]);
    const skuIdx = findCol([/^sku$/, /sku编码/, /物料编码/, /本地sku/, /^msku$/, /产品编码/, /商品编码/]);
    const nameIdx = findCol([/中文品名/, /^品名$/, /产品名称/, /物料名称/, /商品名称/, /规格名称/, /^名称$/]);
    const spuIdx = findCol([/spu系列/, /v3系列名称/, /系列名称/, /产品系列/, /^spu$/, /^系列$/]);
    const catIdx = findCol([/^品类$/, /^分类$/, /产品分类/, /类目/]);
    const cnRankIdx = findCol([/国内排名/, /中国排名/, /cn排名/, /国内top/, /国内星级/]);

    const countryRankCols = {};
    const countryPatterns = {
      VN: [/越南排名/, /vn排名/, /越南top/],
      MY: [/马来排名/, /马来西亚排名/, /my排名/, /马来top/],
      ID: [/印尼排名/, /印度尼西亚排名/, /id排名/, /印尼top/],
      PH: [/菲律宾排名/, /ph排名/, /菲律宾top/],
      SG: [/新加坡排名/, /sg排名/, /新加坡top/],
      TH: [/泰国排名/, /th排名/, /泰国top/],
      IN: [/印度排名/, /in排名/, /印度top/],
      BR: [/巴西排名/, /br排名/, /巴西top/],
      RU: [/俄罗斯排名/, /ru排名/, /俄罗斯top/],
      GB: [/英国排名/, /gb排名/, /英国top/]
    };
    for (const [cc, pats] of Object.entries(countryPatterns)) {
      const cIdx = findCol(pats);
      if (cIdx >= 0) countryRankCols[cc] = cIdx;
    }

    return {
      priceIdx,
      skuIdx,
      nameIdx,
      spuIdx,
      catIdx,
      cnRankIdx,
      countryRankCols,
      hasValidPriceCol: priceIdx >= 0 && (skuIdx >= 0 || nameIdx >= 0 || spuIdx >= 0)
    };
  }

  /**
   * Convert parsed table rows into standardized swiftfx-product-pack-v1 structure,
   * optionally merging into an existing catalog (incremental update for new products / price updates!).
   */
  function buildCatalogFromRows(rows, existingCatalog, mergeMode, versionLabel) {
    if (!rows || rows.length < 2) {
      throw new Error("导入表格为空或缺少数据行");
    }

    // Find header row within first 5 rows (handles tables with a title banner on row 1)
    let headerRowIdx = 0;
    let cols = detectHeaderIndices(rows[0]);
    for (let r = 0; r < Math.min(5, rows.length); r++) {
      const candidate = detectHeaderIndices(rows[r]);
      if (candidate.hasValidPriceCol) {
        headerRowIdx = r;
        cols = candidate;
        break;
      }
    }

    if (!cols.hasValidPriceCol) {
      throw new Error("未识别到「结算价」及「SKU/品名/系列」表头，请确认表头包含：SPU系列名称、SKU编码、中文品名、人民币结算价(CNY)");
    }

    // Seed map & existing star tiers from existing catalog if mergeMode === "merge"
    const skuMap = new Map();
    const seriesTierMeta = new Map(); // seriesName -> { cnTier, cTiers }
    let pmSeries = [];

    function rankNumToTier(rawVal) {
      const n = parseInt(String(rawVal || "").replace(/[^\d]/g, ""), 10);
      if (!Number.isFinite(n) || n <= 0) return 0;
      if (n <= 5) return 3;
      if (n <= 10) return 2;
      if (n <= 15) return 1;
      return 0;
    }

    if (existingCatalog && Array.isArray(existingCatalog.spuList)) {
      for (const s of existingCatalog.spuList) {
        if (s.cnTier || s.cTiers) {
          seriesTierMeta.set(s.name, {
            cnTier: s.cnTier || 0,
            cTiers: Object.assign({}, s.cTiers || {})
          });
          if (s.rawName) {
            seriesTierMeta.set(s.rawName, {
              cnTier: s.cnTier || 0,
              cTiers: Object.assign({}, s.cTiers || {})
            });
          }
        }
      }
    }

    if (mergeMode === "merge" && existingCatalog && Array.isArray(existingCatalog.skus)) {
      pmSeries = Array.isArray(existingCatalog.pmSeries) ? existingCatalog.pmSeries.slice() : [];
      const oldSpus = existingCatalog.spuList || [];
      for (const row of existingCatalog.skus) {
        const [sku, name, sIdx, price] = row;
        const serObj = oldSpus[sIdx];
        skuMap.set(sku, {
          sku,
          name,
          series: serObj ? serObj.name : "默认系列",
          price: price > 0 ? Number(price) : null,
          cat: serObj ? serObj.cat : inferProductCategory(name, "")
        });
      }
    } else if (existingCatalog && Array.isArray(existingCatalog.pmSeries) && mergeMode === "merge") {
      pmSeries = existingCatalog.pmSeries.slice();
    }

    let importedValidCount = 0;
    let skippedZeroCount = 0;

    for (let i = headerRowIdx + 1; i < rows.length; i++) {
      const r = rows[i];
      const rawSku = cols.skuIdx >= 0 ? (r[cols.skuIdx] || "").trim() : "";
      const rawName = cols.nameIdx >= 0 ? (r[cols.nameIdx] || "").trim() : "";
      const rawSpu = cols.spuIdx >= 0 ? (r[cols.spuIdx] || "").trim() : "";
      const rawCat = cols.catIdx >= 0 ? (r[cols.catIdx] || "").trim() : "";
      const rawPriceStr = (r[cols.priceIdx] || "").replace(/[¥￥,\s]/g, "").trim();

      if (!rawSku && !rawName && !rawSpu) continue;

      const parsedPrice = rawPriceStr !== "" ? Number(rawPriceStr) : NaN;
      const validPrice = Number.isFinite(parsedPrice) && parsedPrice > 0 ? Number(parsedPrice.toFixed(2)) : null;

      if (validPrice === null) {
        skippedZeroCount++;
        // Do not overwrite an existing valid price with 0; if unused SKU has 0 price, skip noise
        if (!rawSku || !skuMap.has(rawSku)) continue;
      } else {
        importedValidCount++;
      }

      const skuKey = rawSku || `SPU-${rawSpu || rawName}`;
      const displayName = rawName || rawSpu || skuKey;
      const seriesName =
        rawSpu ||
        (displayName.includes("-") ? displayName.split("-")[0].trim() : displayName) ||
        "自定义导入系列";
      const cat = rawCat || inferProductCategory(displayName, seriesName);

      const prev = skuMap.get(skuKey);
      skuMap.set(skuKey, {
        sku: skuKey,
        name: displayName,
        series: seriesName,
        price: validPrice !== null ? validPrice : (prev ? prev.price : null),
        cat
      });

      // Optional CN & Country Ranking columns -> Star Tiers (1-5 => 3★, 6-10 => 2★, 11-15 => 1★)
      const metaEntry = seriesTierMeta.get(seriesName) || { cnTier: 0, cTiers: {} };
      if (cols.cnRankIdx >= 0 && r[cols.cnRankIdx]) {
        const t = rankNumToTier(r[cols.cnRankIdx]);
        if (t > 0) metaEntry.cnTier = Math.max(metaEntry.cnTier, t);
      }
      for (const [cc, cIdx] of Object.entries(cols.countryRankCols || {})) {
        if (r[cIdx]) {
          const t = rankNumToTier(r[cIdx]);
          if (t > 0) metaEntry.cTiers[cc] = Math.max(metaEntry.cTiers[cc] || 0, t);
        }
      }
      if (metaEntry.cnTier > 0 || Object.keys(metaEntry.cTiers).length > 0) {
        seriesTierMeta.set(seriesName, metaEntry);
      }
    }

    if (importedValidCount === 0 && skuMap.size === 0) {
      throw new Error("未在文件中发现大于 0 的有效人民币结算价记录");
    }

    return rebuildCatalogPayload(Array.from(skuMap.values()), pmSeries, versionLabel || formatTodayVersion(), {
      importedValidCount,
      skippedZeroCount
    }, seriesTierMeta);
  }

  function rebuildCatalogPayload(items, pmSeries, versionStr, importMeta, seriesTierMeta) {
    const groups = new Map();
    for (const it of items) {
      const ser = it.series || "未分类系列";
      if (!groups.has(ser)) groups.set(ser, []);
      groups.get(ser).push(it);
    }

    const sortedSeries = Array.from(groups.entries()).sort((a, b) => {
      const tA = (seriesTierMeta && seriesTierMeta.get(a[0])) || { cnTier: 0, cTiers: {} };
      const tB = (seriesTierMeta && seriesTierMeta.get(b[0])) || { cnTier: 0, cTiers: {} };
      const maxLocA = Math.max(0, ...Object.values(tA.cTiers || {}));
      const maxLocB = Math.max(0, ...Object.values(tB.cTiers || {}));
      const scoreA = maxLocA * 10 + (tA.cnTier || 0) * 8;
      const scoreB = maxLocB * 10 + (tB.cnTier || 0) * 8;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b[1].length - a[1].length;
    });

    const spuList = [];
    const skus = [];
    const rankedCountriesSet = new Set();

    sortedSeries.forEach(([serName, list], idx) => {
      const priced = list.map((x) => x.price).filter((p) => p !== null && p > 0).sort((a, b) => a - b);
      const minP = priced.length ? priced[0] : null;
      const maxP = priced.length ? priced[priced.length - 1] : null;
      const medP = priced.length ? priced[Math.floor(priced.length / 2)] : null;
      const rep = list.find((x) => x.price > 0) || list[0];

      const tierInfo = (seriesTierMeta && seriesTierMeta.get(serName)) || null;
      const spuEntry = {
        idx,
        name: serName,
        cat: list[0].cat || "其他配件",
        count: list.length,
        minP,
        maxP,
        medP,
        repSku: rep.sku,
        repPrice: rep.price
      };
      if (tierInfo) {
        if (tierInfo.cnTier > 0) spuEntry.cnTier = tierInfo.cnTier;
        if (tierInfo.cTiers && Object.keys(tierInfo.cTiers).length > 0) {
          spuEntry.cTiers = tierInfo.cTiers;
          Object.keys(tierInfo.cTiers).forEach((cc) => rankedCountriesSet.add(cc));
        }
      }

      spuList.push(spuEntry);

      for (const x of list) {
        skus.push([x.sku, x.name, idx, x.price]);
      }
    });

    return {
      schema: "swiftfx-product-pack-v1",
      version: versionStr,
      exportedAt: new Date().toISOString(),
      rankedCountries: Array.from(rankedCountriesSet),
      importMeta: importMeta || null,
      stats: {
        pmConfirmedCount: (pmSeries || []).length,
        spuCount: spuList.length,
        skuCount: skus.length,
        pricedSkuCount: skus.filter((s) => s[3] !== null && s[3] > 0).length,
        missingPriceHotSkuCount: skus.filter((s) => s[3] === null).length
      },
      pmSeries: pmSeries || [],
      spuList,
      skus
    };
  }

  function formatTodayVersion() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd} 更新版`;
  }

  // =========================================================================
  // WebCrypto AES-256-GCM Password Encryption / Decryption for Feishu Sync Pack
  // =========================================================================

  async function deriveAesKey(passcode, saltBytes, usages) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(String(passcode)),
      { name: "PBKDF2" },
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      {
        name: "PBKDF2",
        salt: saltBytes,
        iterations: 100000,
        hash: "SHA-256"
      },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      usages
    );
  }

  async function compressBytesGzip(uint8Arr) {
    if (typeof CompressionStream === "undefined") return { compressed: false, bytes: uint8Arr };
    const cs = new CompressionStream("gzip");
    const writer = cs.writable.getWriter();
    writer.write(uint8Arr);
    writer.close();
    const ab = await new Response(cs.readable).arrayBuffer();
    return { compressed: true, bytes: new Uint8Array(ab) };
  }

  async function decompressBytesGzip(uint8Arr) {
    const ds = new DecompressionStream("gzip");
    const writer = ds.writable.getWriter();
    writer.write(uint8Arr);
    writer.close();
    const ab = await new Response(ds.readable).arrayBuffer();
    return new Uint8Array(ab);
  }

  async function sha256Hex(str) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 16);
  }

  async function encryptCatalogWithPasscode(catalogObj, passcode) {
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passcode, salt, ["encrypt"]);
    const rawBytes = new TextEncoder().encode(JSON.stringify(catalogObj));
    const { compressed, bytes } = await compressBytesGzip(rawBytes);
    const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
    const ctB64 = bytesToBase64(new Uint8Array(cipherBuf));
    const hash = await sha256Hex(ctB64);

    const encryptedStr = JSON.stringify({
      format: "swiftfx-aes256gcm-v1",
      kdf: "PBKDF2-SHA256-100000",
      zip: compressed ? "gzip" : "none",
      hash,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      ct: ctB64
    });

    const metaObj = {
      schema: "swiftfx-cloud-meta-v1",
      version: "v" + new Date().toISOString().slice(0, 10).replace(/-/g, "."),
      updatedAt: new Date().toISOString(),
      hash
    };

    return { encryptedStr, metaObj, hash };
  }

  async function encryptDualPermissionPacks(fullCatalog, fullPasscode, litePasscode) {
    const taggedFull = Object.assign({}, fullCatalog, { accessRole: "full" });
    const liteCatalog = buildLiteGuardedCatalog(fullCatalog);

    const fullPack = await encryptCatalogWithPasscode(taggedFull, fullPasscode);
    const litePack = await encryptCatalogWithPasscode(liteCatalog, litePasscode);

    const dualMetaObj = {
      schema: "swiftfx-cloud-meta-v2",
      version: "v" + new Date().toISOString().slice(0, 10).replace(/-/g, "."),
      updatedAt: new Date().toISOString(),
      hash: fullPack.hash,
      fullHash: fullPack.hash,
      liteHash: litePack.hash
    };

    return {
      fullEncryptedStr: fullPack.encryptedStr,
      liteEncryptedStr: litePack.encryptedStr,
      metaObj: dualMetaObj
    };
  }

  async function decryptCatalogWithPasscode(encryptedJsonStr, passcode) {
    const wrapper = JSON.parse(encryptedJsonStr);
    if (!wrapper || wrapper.format !== "swiftfx-aes256gcm-v1") {
      throw new Error("不是有效的加密价格包格式");
    }
    const salt = base64ToBytes(wrapper.salt);
    const iv = base64ToBytes(wrapper.iv);
    const ct = base64ToBytes(wrapper.ct);
    const key = await deriveAesKey(passcode, salt, ["decrypt"]);
    let plainBuf;
    try {
      plainBuf = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
    } catch (_) {
      throw new Error("团队授权口令不正确，无法解密价格库");
    }
    let outBytes = new Uint8Array(plainBuf);
    if (wrapper.zip === "gzip") {
      outBytes = await decompressBytesGzip(outBytes);
    }
    const jsonStr = new TextDecoder("utf-8").decode(outBytes);
    const parsed = JSON.parse(jsonStr);
    if (!parsed || parsed.schema !== "swiftfx-product-pack-v1") {
      throw new Error("解密后数据结构无效");
    }
    parsed._syncHash = wrapper.hash || "";
    return parsed;
  }

  function bytesToBase64(bytes) {
    let bin = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  function base64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  // =========================================================================
  // IndexedDB Large Offline Catalog Storage (Supports 15,000+ SKUs on iOS PWA)
  // =========================================================================

  const DB_NAME = "SwiftFXCatalogDB";
  const STORE_NAME = "catalogs";
  const RECORD_KEY = "active_catalog";

  function openIdb() {
    return new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error("IndexedDB timeout"));
        }
      }, 1200);
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            resolve(req.result);
          }
        };
        req.onerror = () => {
          if (!settled) {
            settled = true;
            clearTimeout(timer);
            reject(req.error);
          }
        };
      } catch (err) {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      }
    });
  }

  async function saveCatalogToDevice(catalogObj) {
    const db = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(catalogObj, RECORD_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadCatalogFromDevice() {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (_) {
      return null;
    }
  }

  async function clearCatalogFromDevice() {
    try {
      const db = await openIdb();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete(RECORD_KEY);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch (_) {
      return false;
    }
  }

  const exported = {
    DEFAULT_PRICE_MARKETS,
    PRICE_MARKET_MAP,
    getPriceMarketMeta,
    getCountryPriceFallbackChain,
    resolveProductCountryPrice,
    COUNTRY_CHANNEL_PRESETS,
    calculateKolDeal,
    calculateKolDealLite,
    buildLiteGuardedCatalog,
    encryptDualPermissionPacks,
    inferProductCategory,
    parseCsvRows,
    parseXlsxBuffer,
    detectHeaderIndices,
    buildCatalogFromRows,
    rebuildCatalogPayload,
    encryptCatalogWithPasscode,
    decryptCatalogWithPasscode,
    saveCatalogToDevice,
    loadCatalogFromDevice,
    clearCatalogFromDevice
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.FXDealEngine = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
