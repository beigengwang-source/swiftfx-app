// 出海算账通 (SwiftFX GTM) v3.1 — Global 5-Continent × 45-Country Tax, Tariff, Platform & KOL Benchmark Registry
// Shared single source of truth for:
//   • Tab 2 (🎯 达人谈单): Continent → Country 2-step selector, Local Currency auto-binding, Platform Fee %,
//     Cancel/Return %, KOL Commission % & KOL Ad-Boost % (给达人投流加热行业基准费率)
//   • Tab 3 (⛓️ 价值链测算): Mandatory Country VAT/GST/SST/PPN/IVA, Category Import Tariffs, First-Leg & Local Fulfillment

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FXGlobalCountries = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const GLOBAL_CONTINENTS = [
    { id: "asia", label: "🌏 亚洲 (东南亚 / 东亚 / 南亚 · 17国)", shortLabel: "🌏 亚洲" },
    { id: "europe", label: "🇪🇺 欧洲 (西欧 / 北欧 / 东欧 · 12国)", shortLabel: "🇪🇺 欧洲" },
    { id: "americas", label: "🌎 美洲 (北美 / 拉美 · 8国)", shortLabel: "🌎 美洲" },
    { id: "mea", label: "🕌 中东与非洲 (中东 / 中亚 / 非洲 · 6国)", shortLabel: "🕌 中东/非洲" },
    { id: "oceania", label: "🦘 大洋洲 (澳 / 新 · 2国)", shortLabel: "🦘 大洋洲" }
  ];

  // Helper to build consistent category maps from base tariff / shipping / local fulfillment numbers
  function makeCountry(cfg) {
    const tBase = cfg.baseTariff ?? 10;
    const shipBase = cfg.baseFirstLegCny ?? 4.0;
    const fulBase = cfg.baseFulfillLocal ?? 4.0;
    return {
      code: cfg.code,
      continent: cfg.continent,
      subRegion: cfg.subRegion || "",
      name: cfg.name,
      flag: cfg.flag,
      currency: cfg.currency,
      taxName: cfg.taxName || "VAT 增值税",
      vatPct: cfg.vatPct ?? 10,
      vatMode: cfg.vatMode || "inclusive",
      defaultOnlinePlatform: cfg.defaultOnlinePlatform || "tiktok",
      // Deal-Desk (Tab 2) Industry Baselines
      platformFeePct: cfg.platformFeePct ?? 20,
      returnCancelPct: cfg.returnCancelPct ?? 12,
      kolCommissionPct: cfg.kolCommissionPct ?? 10,
      kolAdBoostPct: cfg.kolAdBoostPct ?? 10,
      defaultSamplePriceLocal: cfg.defaultSamplePriceLocal ?? 100,
      defaultFlatFeeLocal: cfg.defaultFlatFeeLocal ?? 300,
      // Value-Chain (Tab 3) Category Baselines
      tariffs: cfg.tariffs || {
        case: tBase,
        film: Math.max(0, Number((tBase * 0.85).toFixed(1))),
        powerbank: tBase,
        charger: tBase,
        fan: Number((tBase * 1.15).toFixed(1))
      },
      firstLegCny: cfg.firstLegCny || {
        case: shipBase,
        film: Number((shipBase * 0.78).toFixed(1)),
        powerbank: Number((shipBase * 2.8).toFixed(1)),
        charger: Number((shipBase * 1.55).toFixed(1)),
        fan: Number((shipBase * 3.8).toFixed(1))
      },
      fulfillLocal: cfg.fulfillLocal || {
        case: fulBase,
        film: Number((fulBase * 0.9).toFixed(2)),
        powerbank: Number((fulBase * 1.3).toFixed(2)),
        charger: Number((fulBase * 1.1).toFixed(2)),
        fan: Number((fulBase * 1.55).toFixed(2))
      }
    };
  }

  const GLOBAL_COUNTRIES = [
    // ================= 1. 亚洲 (东南亚 / 南亚 / 东亚 · 17国) =================
    makeCountry({
      code: "VN", continent: "asia", subRegion: "东南亚与南亚", name: "越南", flag: "🇻🇳", currency: "VND",
      taxName: "VAT 增值税", vatPct: 8, vatMode: "inclusive", defaultOnlinePlatform: "tiktok",
      platformFeePct: 22, returnCancelPct: 15, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 590000, defaultFlatFeeLocal: 5000000,
      tariffs: { case: 12, film: 12, powerbank: 10, charger: 10, fan: 15 },
      firstLegCny: { case: 2.2, film: 1.8, powerbank: 6.5, charger: 3.5, fan: 9.5 },
      fulfillLocal: { case: 18000, film: 16000, powerbank: 24000, charger: 20000, fan: 28000 }
    }),
    makeCountry({
      code: "MY", continent: "asia", subRegion: "东南亚与南亚", name: "马来西亚", flag: "🇲🇾", currency: "MYR",
      taxName: "SST / LVG税", vatPct: 10, vatMode: "inclusive", defaultOnlinePlatform: "shopee",
      platformFeePct: 18, returnCancelPct: 10, kolCommissionPct: 10, kolAdBoostPct: 9,
      defaultSamplePriceLocal: 109, defaultFlatFeeLocal: 800,
      tariffs: { case: 5, film: 5, powerbank: 5, charger: 5, fan: 8 },
      firstLegCny: { case: 2.6, film: 2.0, powerbank: 7.5, charger: 4.0, fan: 11.0 },
      fulfillLocal: { case: 4.2, film: 3.8, powerbank: 5.5, charger: 4.6, fan: 6.8 }
    }),
    makeCountry({
      code: "ID", continent: "asia", subRegion: "东南亚与南亚", name: "印度尼西亚", flag: "🇮🇩", currency: "IDR",
      taxName: "PPN 增值税", vatPct: 12, vatMode: "inclusive", defaultOnlinePlatform: "tiktok",
      platformFeePct: 21, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 399000, defaultFlatFeeLocal: 3500000,
      tariffs: { case: 12.5, film: 10, powerbank: 10, charger: 10, fan: 15 },
      firstLegCny: { case: 3.8, film: 3.0, powerbank: 10.5, charger: 5.5, fan: 15.0 },
      fulfillLocal: { case: 14000, film: 12500, powerbank: 19000, charger: 15500, fan: 23000 }
    }),
    makeCountry({
      code: "PH", continent: "asia", subRegion: "东南亚与南亚", name: "菲律宾", flag: "🇵🇭", currency: "PHP",
      taxName: "VAT 增值税", vatPct: 12, vatMode: "inclusive", defaultOnlinePlatform: "tiktok",
      platformFeePct: 19, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 1390, defaultFlatFeeLocal: 12000,
      tariffs: { case: 7, film: 7, powerbank: 5, charger: 5, fan: 10 },
      firstLegCny: { case: 2.8, film: 2.2, powerbank: 8.5, charger: 4.5, fan: 12.0 },
      fulfillLocal: { case: 55, film: 48, powerbank: 72, charger: 60, fan: 88 }
    }),
    makeCountry({
      code: "TH", continent: "asia", subRegion: "东南亚与南亚", name: "泰国", flag: "🇹🇭", currency: "THB",
      taxName: "VAT 增值税", vatPct: 7, vatMode: "inclusive", defaultOnlinePlatform: "tiktok",
      platformFeePct: 20, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 850, defaultFlatFeeLocal: 7500,
      tariffs: { case: 10, film: 10, powerbank: 10, charger: 10, fan: 12 },
      firstLegCny: { case: 2.4, film: 1.9, powerbank: 7.0, charger: 3.8, fan: 10.5 },
      fulfillLocal: { case: 32, film: 28, powerbank: 42, charger: 35, fan: 52 }
    }),
    makeCountry({
      code: "SG", continent: "asia", subRegion: "东南亚与南亚", name: "新加坡", flag: "🇸🇬", currency: "SGD",
      taxName: "GST 消费税", vatPct: 9, vatMode: "inclusive", defaultOnlinePlatform: "shopee",
      platformFeePct: 16, returnCancelPct: 8, kolCommissionPct: 10, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 36, defaultFlatFeeLocal: 300,
      tariffs: { case: 0, film: 0, powerbank: 0, charger: 0, fan: 0 },
      firstLegCny: { case: 3.0, film: 2.4, powerbank: 8.0, charger: 4.5, fan: 11.5 },
      fulfillLocal: { case: 2.4, film: 2.1, powerbank: 3.2, charger: 2.6, fan: 3.9 }
    }),
    makeCountry({
      code: "IN", continent: "asia", subRegion: "东南亚与南亚", name: "印度", flag: "🇮🇳", currency: "INR",
      taxName: "GST 商品服务税", vatPct: 18, vatMode: "inclusive", defaultOnlinePlatform: "amazon",
      platformFeePct: 24, returnCancelPct: 14, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 2299, defaultFlatFeeLocal: 20000,
      tariffs: { case: 20, film: 15, powerbank: 20, charger: 20, fan: 20 },
      firstLegCny: { case: 4.2, film: 3.2, powerbank: 13.0, charger: 6.5, fan: 16.5 },
      fulfillLocal: { case: 85, film: 75, powerbank: 115, charger: 95, fan: 140 }
    }),
    makeCountry({
      code: "PK", continent: "asia", subRegion: "东南亚与南亚", name: "巴基斯坦", flag: "🇵🇰", currency: "PKR",
      taxName: "GST 销售税", vatPct: 18, defaultOnlinePlatform: "lazada",
      platformFeePct: 19, returnCancelPct: 15, kolCommissionPct: 8, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 6500, defaultFlatFeeLocal: 50000,
      baseTariff: 16, baseFirstLegCny: 4.5, baseFulfillLocal: 260
    }),
    makeCountry({
      code: "BD", continent: "asia", subRegion: "东南亚与南亚", name: "孟加拉国", flag: "🇧🇩", currency: "BDT",
      taxName: "VAT 增值税", vatPct: 15, defaultOnlinePlatform: "lazada",
      platformFeePct: 18, returnCancelPct: 14, kolCommissionPct: 8, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 2800, defaultFlatFeeLocal: 22000,
      baseTariff: 15, baseFirstLegCny: 4.2, baseFulfillLocal: 110
    }),
    makeCountry({
      code: "KH", continent: "asia", subRegion: "东南亚与南亚", name: "柬埔寨", flag: "🇰🇭", currency: "KHR",
      taxName: "VAT 增值税", vatPct: 10, defaultOnlinePlatform: "tiktok",
      platformFeePct: 16, returnCancelPct: 11, kolCommissionPct: 8, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 88000, defaultFlatFeeLocal: 600000,
      baseTariff: 7, baseFirstLegCny: 2.8, baseFulfillLocal: 6000
    }),
    makeCountry({
      code: "LA", continent: "asia", subRegion: "东南亚与南亚", name: "老挝", flag: "🇱🇦", currency: "LAK",
      taxName: "VAT 增值税", vatPct: 10, defaultOnlinePlatform: "tiktok",
      platformFeePct: 16, returnCancelPct: 11, kolCommissionPct: 8, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 480000, defaultFlatFeeLocal: 3500000,
      baseTariff: 8, baseFirstLegCny: 3.0, baseFulfillLocal: 32000
    }),
    makeCountry({
      code: "MM", continent: "asia", subRegion: "东南亚与南亚", name: "缅甸", flag: "🇲🇲", currency: "MMK",
      taxName: "商业流转税", vatPct: 5, defaultOnlinePlatform: "shopee",
      platformFeePct: 15, returnCancelPct: 12, kolCommissionPct: 8, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 48000, defaultFlatFeeLocal: 350000,
      baseTariff: 7.5, baseFirstLegCny: 3.2, baseFulfillLocal: 3500
    }),
    makeCountry({
      code: "JP", continent: "asia", subRegion: "东亚与港澳台", name: "日本", flag: "🇯🇵", currency: "JPY",
      taxName: "JCT 消费税", vatPct: 10, defaultOnlinePlatform: "amazon",
      platformFeePct: 18, returnCancelPct: 6, kolCommissionPct: 10, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 3980, defaultFlatFeeLocal: 45000,
      tariffs: { case: 0, film: 0, powerbank: 0, charger: 0, fan: 0 },
      baseFirstLegCny: 3.2, baseFulfillLocal: 460
    }),
    makeCountry({
      code: "KR", continent: "asia", subRegion: "东亚与港澳台", name: "韩国", flag: "🇰🇷", currency: "KRW",
      taxName: "VAT 附加税", vatPct: 10, defaultOnlinePlatform: "dtc",
      platformFeePct: 16, returnCancelPct: 8, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 32900, defaultFlatFeeLocal: 350000,
      baseTariff: 8, baseFirstLegCny: 2.8, baseFulfillLocal: 3500
    }),
    makeCountry({
      code: "HK", continent: "asia", subRegion: "东亚与港澳台", name: "中国香港", flag: "🇭🇰", currency: "HKD",
      taxName: "零流转税 (免税港)", vatPct: 0, vatMode: "addon", defaultOnlinePlatform: "dtc",
      platformFeePct: 12, returnCancelPct: 6, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 198, defaultFlatFeeLocal: 2000,
      tariffs: { case: 0, film: 0, powerbank: 0, charger: 0, fan: 0 },
      baseFirstLegCny: 1.8, baseFulfillLocal: 22
    }),
    makeCountry({
      code: "TW", continent: "asia", subRegion: "东亚与港澳台", name: "中国台湾", flag: "🇹🇼", currency: "TWD",
      taxName: "营业税", vatPct: 5, defaultOnlinePlatform: "shopee",
      platformFeePct: 15, returnCancelPct: 8, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 890, defaultFlatFeeLocal: 8000,
      baseTariff: 5, baseFirstLegCny: 2.5, baseFulfillLocal: 65
    }),
    makeCountry({
      code: "MO", continent: "asia", subRegion: "东亚与港澳台", name: "中国澳门", flag: "🇲🇴", currency: "MOP",
      taxName: "零流转税", vatPct: 0, vatMode: "addon", defaultOnlinePlatform: "dtc",
      platformFeePct: 12, returnCancelPct: 6, kolCommissionPct: 10, kolAdBoostPct: 8,
      defaultSamplePriceLocal: 208, defaultFlatFeeLocal: 2000,
      tariffs: { case: 0, film: 0, powerbank: 0, charger: 0, fan: 0 },
      baseFirstLegCny: 2.0, baseFulfillLocal: 25
    }),

    // ================= 2. 欧洲 (西欧 / 北欧 / 东欧 · 12国) =================
    makeCountry({
      code: "GB", continent: "europe", subRegion: "西欧与欧盟", name: "英国", flag: "🇬🇧", currency: "GBP",
      taxName: "UK VAT 增值税", vatPct: 20, defaultOnlinePlatform: "amazon",
      platformFeePct: 23, returnCancelPct: 12, kolCommissionPct: 12, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 25.99, defaultFlatFeeLocal: 250,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.5 },
      firstLegCny: { case: 4.5, film: 3.4, powerbank: 13.5, charger: 7.0, fan: 18.0 },
      fulfillLocal: { case: 3.15, film: 2.95, powerbank: 3.85, charger: 3.45, fan: 4.65 }
    }),
    makeCountry({
      code: "DE", continent: "europe", subRegion: "西欧与欧盟", name: "德国", flag: "🇩🇪", currency: "EUR",
      taxName: "MwSt 增值税", vatPct: 19, defaultOnlinePlatform: "amazon",
      platformFeePct: 22, returnCancelPct: 14, kolCommissionPct: 10, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 29.99, defaultFlatFeeLocal: 280,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.7 },
      baseFirstLegCny: 4.5, baseFulfillLocal: 3.55
    }),
    makeCountry({
      code: "FR", continent: "europe", subRegion: "西欧与欧盟", name: "法国", flag: "🇫🇷", currency: "EUR",
      taxName: "TVA 增值税", vatPct: 20, defaultOnlinePlatform: "amazon",
      platformFeePct: 22, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 29.99, defaultFlatFeeLocal: 280,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.7 },
      baseFirstLegCny: 4.6, baseFulfillLocal: 3.75
    }),
    makeCountry({
      code: "IT", continent: "europe", subRegion: "西欧与欧盟", name: "意大利", flag: "🇮🇹", currency: "EUR",
      taxName: "IVA 增值税", vatPct: 22, defaultOnlinePlatform: "amazon",
      platformFeePct: 23, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 11,
      defaultSamplePriceLocal: 29.99, defaultFlatFeeLocal: 260,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.7 },
      baseFirstLegCny: 4.7, baseFulfillLocal: 3.85
    }),
    makeCountry({
      code: "ES", continent: "europe", subRegion: "西欧与欧盟", name: "西班牙", flag: "🇪🇸", currency: "EUR",
      taxName: "IVA 增值税", vatPct: 21, defaultOnlinePlatform: "amazon",
      platformFeePct: 22, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 11,
      defaultSamplePriceLocal: 28.99, defaultFlatFeeLocal: 250,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.7 },
      baseFirstLegCny: 4.7, baseFulfillLocal: 3.65
    }),
    makeCountry({
      code: "NL", continent: "europe", subRegion: "西欧与欧盟", name: "荷兰", flag: "🇳🇱", currency: "EUR",
      taxName: "BTW 增值税", vatPct: 21, defaultOnlinePlatform: "amazon",
      platformFeePct: 21, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 11,
      defaultSamplePriceLocal: 29.99, defaultFlatFeeLocal: 260,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.7 },
      baseFirstLegCny: 4.4, baseFulfillLocal: 3.5
    }),
    makeCountry({
      code: "PL", continent: "europe", subRegion: "中东欧与北欧", name: "波兰", flag: "🇵🇱", currency: "PLN",
      taxName: "PTU 增值税", vatPct: 23, defaultOnlinePlatform: "amazon",
      platformFeePct: 21, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 119, defaultFlatFeeLocal: 1000,
      tariffs: { case: 4.7, film: 3.5, powerbank: 2.7, charger: 3.3, fan: 4.7 },
      baseFirstLegCny: 4.5, baseFulfillLocal: 13.5
    }),
    makeCountry({
      code: "CH", continent: "europe", subRegion: "西欧与欧盟", name: "瑞士", flag: "🇨🇭", currency: "CHF",
      taxName: "MWST 增值税", vatPct: 8.1, defaultOnlinePlatform: "amazon",
      platformFeePct: 18, returnCancelPct: 10, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 29.9, defaultFlatFeeLocal: 280,
      baseTariff: 3.0, baseFirstLegCny: 4.8, baseFulfillLocal: 4.2
    }),
    makeCountry({
      code: "SE", continent: "europe", subRegion: "中东欧与北欧", name: "瑞典", flag: "🇸🇪", currency: "SEK",
      taxName: "Moms 增值税", vatPct: 25, defaultOnlinePlatform: "amazon",
      platformFeePct: 23, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 329, defaultFlatFeeLocal: 2800,
      baseTariff: 4.7, baseFirstLegCny: 4.8, baseFulfillLocal: 42
    }),
    makeCountry({
      code: "NO", continent: "europe", subRegion: "中东欧与北欧", name: "挪威", flag: "🇳🇴", currency: "NOK",
      taxName: "MVA 增值税", vatPct: 25, defaultOnlinePlatform: "dtc",
      platformFeePct: 22, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 329, defaultFlatFeeLocal: 2800,
      baseTariff: 4.0, baseFirstLegCny: 5.0, baseFulfillLocal: 45
    }),
    makeCountry({
      code: "DK", continent: "europe", subRegion: "中东欧与北欧", name: "丹麦", flag: "🇩🇰", currency: "DKK",
      taxName: "Moms 增值税", vatPct: 25, defaultOnlinePlatform: "amazon",
      platformFeePct: 23, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 229, defaultFlatFeeLocal: 2000,
      baseTariff: 4.7, baseFirstLegCny: 4.7, baseFulfillLocal: 30
    }),
    makeCountry({
      code: "RU", continent: "europe", subRegion: "中东欧与北欧", name: "俄罗斯", flag: "🇷🇺", currency: "RUB",
      taxName: "NDS 增值税", vatPct: 20, defaultOnlinePlatform: "ozon",
      platformFeePct: 25, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 2490, defaultFlatFeeLocal: 22000,
      tariffs: { case: 6.5, film: 5, powerbank: 8, charger: 7.5, fan: 10 },
      firstLegCny: { case: 4.8, film: 3.6, powerbank: 12.5, charger: 6.8, fan: 17.0 },
      fulfillLocal: { case: 185, film: 165, powerbank: 240, charger: 205, fan: 290 }
    }),

    // ================= 3. 美洲 (北美 / 拉美 · 8国) =================
    makeCountry({
      code: "US", continent: "americas", subRegion: "北美", name: "美国", flag: "🇺🇸", currency: "USD",
      taxName: "Sales Tax (平台代收填0)", vatPct: 0, vatMode: "addon", defaultOnlinePlatform: "amazon",
      platformFeePct: 18, returnCancelPct: 12, kolCommissionPct: 12, kolAdBoostPct: 15,
      defaultSamplePriceLocal: 29.99, defaultFlatFeeLocal: 300,
      tariffs: { case: 12.5, film: 10.5, powerbank: 18.4, charger: 15.0, fan: 17.5 },
      firstLegCny: { case: 4.2, film: 3.2, powerbank: 13.0, charger: 6.8, fan: 17.5 },
      fulfillLocal: { case: 4.25, film: 3.95, powerbank: 5.35, charger: 4.75, fan: 6.45 }
    }),
    makeCountry({
      code: "CA", continent: "americas", subRegion: "北美", name: "加拿大", flag: "🇨🇦", currency: "CAD",
      taxName: "GST 联邦销售税", vatPct: 5, defaultOnlinePlatform: "amazon",
      platformFeePct: 18, returnCancelPct: 11, kolCommissionPct: 12, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 39.99, defaultFlatFeeLocal: 400,
      baseTariff: 6, baseFirstLegCny: 4.5, baseFulfillLocal: 5.8
    }),
    makeCountry({
      code: "MX", continent: "americas", subRegion: "拉丁美洲", name: "墨西哥", flag: "🇲🇽", currency: "MXN",
      taxName: "IVA 增值税", vatPct: 16, defaultOnlinePlatform: "meli",
      platformFeePct: 22, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 549, defaultFlatFeeLocal: 5000,
      tariffs: { case: 15, film: 10, powerbank: 15, charger: 15, fan: 15 },
      firstLegCny: { case: 5.2, film: 3.9, powerbank: 14.5, charger: 7.8, fan: 19.5 },
      fulfillLocal: { case: 72, film: 65, powerbank: 92, charger: 78, fan: 112 }
    }),
    makeCountry({
      code: "BR", continent: "americas", subRegion: "拉丁美洲", name: "巴西", flag: "🇧🇷", currency: "BRL",
      taxName: "ICMS / 流转综合税", vatPct: 18, defaultOnlinePlatform: "meli",
      platformFeePct: 32, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 179, defaultFlatFeeLocal: 1500,
      tariffs: { case: 18, film: 16, powerbank: 18, charger: 18, fan: 20 },
      firstLegCny: { case: 6.5, film: 4.8, powerbank: 18.0, charger: 9.5, fan: 24.0 },
      fulfillLocal: { case: 16, film: 14, powerbank: 21, charger: 17.5, fan: 25 }
    }),
    makeCountry({
      code: "CL", continent: "americas", subRegion: "拉丁美洲", name: "智利", flag: "🇨🇱", currency: "CLP",
      taxName: "IVA 增值税", vatPct: 19, defaultOnlinePlatform: "meli",
      platformFeePct: 21, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 26990, defaultFlatFeeLocal: 250000,
      baseTariff: 6, baseFirstLegCny: 5.8, baseFulfillLocal: 3400
    }),
    makeCountry({
      code: "CO", continent: "americas", subRegion: "拉丁美洲", name: "哥伦比亚", flag: "🇨🇴", currency: "COP",
      taxName: "IVA 增值税", vatPct: 19, defaultOnlinePlatform: "meli",
      platformFeePct: 21, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 99000, defaultFlatFeeLocal: 900000,
      baseTariff: 10, baseFirstLegCny: 5.8, baseFulfillLocal: 12500
    }),
    makeCountry({
      code: "PE", continent: "americas", subRegion: "拉丁美洲", name: "秘鲁", flag: "🇵🇪", currency: "PEN",
      taxName: "IGV 增值税", vatPct: 18, defaultOnlinePlatform: "meli",
      platformFeePct: 20, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 99, defaultFlatFeeLocal: 900,
      baseTariff: 6, baseFirstLegCny: 5.8, baseFulfillLocal: 12
    }),
    makeCountry({
      code: "AR", continent: "americas", subRegion: "拉丁美洲", name: "阿根廷", flag: "🇦🇷", currency: "ARS",
      taxName: "IVA 增值税", vatPct: 21, defaultOnlinePlatform: "meli",
      platformFeePct: 24, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 45000, defaultFlatFeeLocal: 380000,
      baseTariff: 18, baseFirstLegCny: 6.5, baseFulfillLocal: 5200
    }),

    // ================= 4. 中东与非洲 (中东 / 中亚 / 非洲 · 6国) =================
    makeCountry({
      code: "AE", continent: "mea", subRegion: "中东与中亚", name: "阿联酋", flag: "🇦🇪", currency: "AED",
      taxName: "VAT 增值税", vatPct: 5, defaultOnlinePlatform: "amazon",
      platformFeePct: 16, returnCancelPct: 10, kolCommissionPct: 10, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 109, defaultFlatFeeLocal: 1000,
      baseTariff: 5, baseFirstLegCny: 4.0, baseFulfillLocal: 13
    }),
    makeCountry({
      code: "SA", continent: "mea", subRegion: "中东与中亚", name: "沙特阿拉伯", flag: "🇸🇦", currency: "SAR",
      taxName: "VAT 增值税", vatPct: 15, defaultOnlinePlatform: "amazon",
      platformFeePct: 19, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 119, defaultFlatFeeLocal: 1100,
      baseTariff: 5, baseFirstLegCny: 4.4, baseFulfillLocal: 15
    }),
    makeCountry({
      code: "TR", continent: "mea", subRegion: "中东与中亚", name: "土耳其", flag: "🇹🇷", currency: "TRY",
      taxName: "KDV 增值税", vatPct: 20, defaultOnlinePlatform: "amazon",
      platformFeePct: 22, returnCancelPct: 12, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 1290, defaultFlatFeeLocal: 12000,
      baseTariff: 12, baseFirstLegCny: 4.6, baseFulfillLocal: 130
    }),
    makeCountry({
      code: "KZ", continent: "mea", subRegion: "中东与中亚", name: "哈萨克斯坦", flag: "🇰🇿", currency: "KZT",
      taxName: "VAT 增值税", vatPct: 12, defaultOnlinePlatform: "ozon",
      platformFeePct: 19, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 9,
      defaultSamplePriceLocal: 13500, defaultFlatFeeLocal: 120000,
      baseTariff: 7.5, baseFirstLegCny: 4.6, baseFulfillLocal: 1300
    }),
    makeCountry({
      code: "EG", continent: "mea", subRegion: "非洲", name: "埃及", flag: "🇪🇬", currency: "EGP",
      taxName: "VAT 增值税", vatPct: 14, defaultOnlinePlatform: "amazon",
      platformFeePct: 19, returnCancelPct: 13, kolCommissionPct: 10, kolAdBoostPct: 9,
      defaultSamplePriceLocal: 1450, defaultFlatFeeLocal: 12000,
      baseTariff: 15, baseFirstLegCny: 4.8, baseFulfillLocal: 145
    }),
    makeCountry({
      code: "ZA", continent: "mea", subRegion: "非洲", name: "南非", flag: "🇿🇦", currency: "ZAR",
      taxName: "VAT 增值税", vatPct: 15, defaultOnlinePlatform: "amazon",
      platformFeePct: 19, returnCancelPct: 11, kolCommissionPct: 10, kolAdBoostPct: 10,
      defaultSamplePriceLocal: 499, defaultFlatFeeLocal: 4500,
      baseTariff: 10, baseFirstLegCny: 5.5, baseFulfillLocal: 65
    }),

    // ================= 5. 大洋洲 (2国) =================
    makeCountry({
      code: "AU", continent: "oceania", subRegion: "大洋洲", name: "澳大利亚", flag: "🇦🇺", currency: "AUD",
      taxName: "GST 消费税", vatPct: 10, defaultOnlinePlatform: "amazon",
      platformFeePct: 18, returnCancelPct: 10, kolCommissionPct: 10, kolAdBoostPct: 12,
      defaultSamplePriceLocal: 44.99, defaultFlatFeeLocal: 400,
      baseTariff: 5, baseFirstLegCny: 4.2, baseFulfillLocal: 6.2
    }),
    makeCountry({
      code: "NZ", continent: "oceania", subRegion: "大洋洲", name: "新西兰", flag: "🇳🇿", currency: "NZD",
      taxName: "GST 消费税", vatPct: 15, defaultOnlinePlatform: "dtc",
      platformFeePct: 19, returnCancelPct: 10, kolCommissionPct: 10, kolAdBoostPct: 11,
      defaultSamplePriceLocal: 49.99, defaultFlatFeeLocal: 450,
      baseTariff: 5, baseFirstLegCny: 4.5, baseFulfillLocal: 7.2
    })
  ];

  const COUNTRY_MAP = {};
  for (const c of GLOBAL_COUNTRIES) {
    COUNTRY_MAP[c.code] = c;
  }

  function getGlobalCountry(code) {
    return COUNTRY_MAP[code] || COUNTRY_MAP.VN;
  }

  function getCountriesByContinent(continentId) {
    return GLOBAL_COUNTRIES.filter((c) => c.continent === continentId);
  }

  return {
    GLOBAL_CONTINENTS,
    GLOBAL_COUNTRIES,
    COUNTRY_MAP,
    getGlobalCountry,
    getCountriesByContinent
  };
});
