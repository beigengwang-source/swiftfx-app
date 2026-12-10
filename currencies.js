// Global & Cross-Border E-Commerce Currency Catalog
// Baseline snapshot verified via open.er-api.com on 2026-12-10 UTC

(function (root) {
  const BASELINE_META = {
    updatedAt: "2026-12-10T08:02:32+08:00",
    source: "内置基准快照 (2026-12-10)"
  };

  const BASELINE_USD_RATES = {
    USD: 1,
    CNY: 6.68555,
    VND: 25935.796251,
    IDR: 18364.043348,
    MYR: 4.134725,
    PHP: 64.188229,
    SGD: 1.292516,
    GBP: 0.766716,
    EUR: 0.919055,
    HKD: 7.828355,
    JPY: 161.117008,
    THB: 33.874088,
    INR: 92.641502,
    BRL: 5.689877,
    RUB: 82.686263,
    KRW: 1319.26408,
    TWD: 33.030219,
    AUD: 1.516208,
    CAD: 1.427802,
    CHF: 0.854298,
    AED: 3.6725,
    SAR: 3.75,
    MXN: 19.779953,
    TRY: 51.094721,
    NZD: 1.840223,
    SEK: 10.33555,
    NOK: 9.828842,
    DKK: 6.872712,
    PLN: 4.088068,
    ZAR: 17.369292,
    MOP: 8.063459,
    ARS: 1624.4364,
    CLP: 1027.859951,
    COP: 3497.854643,
    PEN: 3.465758,
    EGP: 54.072342,
    PKR: 276.248709,
    BDT: 124.500653,
    LAK: 22474.637381,
    KHR: 4073.297694,
    MMK: 2099.379426,
    KZT: 468.074468
  };

  const CURRENCY_CATALOG = [
    // 核心常用
    { code: "CNY", name: "人民币", nameEn: "Chinese Yuan", symbol: "¥", flag: "🇨🇳", decimals: 2, unitHint: "元", region: "核心常用" },
    { code: "USD", name: "美元", nameEn: "US Dollar", symbol: "$", flag: "🇺🇸", decimals: 2, unitHint: "美元", region: "核心常用" },
    { code: "GBP", name: "英镑", nameEn: "British Pound", symbol: "£", flag: "🇬🇧", decimals: 2, unitHint: "英镑", region: "核心常用" },
    { code: "EUR", name: "欧元", nameEn: "Euro", symbol: "€", flag: "🇪🇺", decimals: 2, unitHint: "欧元", region: "核心常用" },
    { code: "HKD", name: "港币", nameEn: "Hong Kong Dollar", symbol: "HK$", flag: "🇭🇰", decimals: 2, unitHint: "港币", region: "核心常用" },
    { code: "JPY", name: "日元", nameEn: "Japanese Yen", symbol: "JP¥", flag: "🇯🇵", decimals: 1, unitHint: "日元", region: "核心常用" },

    // 新兴与东南亚/南亚市场
    { code: "VND", name: "越南盾", nameEn: "Vietnamese Dong", symbol: "₫", flag: "🇻🇳", decimals: 0, unitHint: "盾", region: "东南亚与南亚" },
    { code: "IDR", name: "印尼盾", nameEn: "Indonesian Rupiah", symbol: "Rp", flag: "🇮🇩", decimals: 0, unitHint: "印尼盾", region: "东南亚与南亚" },
    { code: "MYR", name: "马来西亚林吉特", nameEn: "Malaysian Ringgit", symbol: "RM", flag: "🇲🇾", decimals: 2, unitHint: "马币", region: "东南亚与南亚" },
    { code: "PHP", name: "菲律宾比索", nameEn: "Philippine Peso", symbol: "₱", flag: "🇵🇭", decimals: 2, unitHint: "比索", region: "东南亚与南亚" },
    { code: "SGD", name: "新加坡元", nameEn: "Singapore Dollar", symbol: "S$", flag: "🇸🇬", decimals: 2, unitHint: "新币", region: "东南亚与南亚" },
    { code: "THB", name: "泰铢", nameEn: "Thai Baht", symbol: "฿", flag: "🇹🇭", decimals: 2, unitHint: "泰铢", region: "东南亚与南亚" },
    { code: "INR", name: "印度卢比", nameEn: "Indian Rupee", symbol: "₹", flag: "🇮🇳", decimals: 2, unitHint: "卢比", region: "东南亚与南亚" },
    { code: "PKR", name: "巴基斯坦卢比", nameEn: "Pakistani Rupee", symbol: "Rs", flag: "🇵🇰", decimals: 2, unitHint: "卢比", region: "东南亚与南亚" },
    { code: "BDT", name: "孟加拉塔卡", nameEn: "Bangladeshi Taka", symbol: "৳", flag: "🇧🇩", decimals: 2, unitHint: "塔卡", region: "东南亚与南亚" },
    { code: "LAK", name: "老挝基普", nameEn: "Lao Kip", symbol: "₭", flag: "🇱🇦", decimals: 0, unitHint: "基普", region: "东南亚与南亚" },
    { code: "KHR", name: "柬埔寨瑞尔", nameEn: "Cambodian Riel", symbol: "៛", flag: "🇰🇭", decimals: 0, unitHint: "瑞尔", region: "东南亚与南亚" },
    { code: "MMK", name: "缅甸元", nameEn: "Myanmar Kyat", symbol: "K", flag: "🇲🇲", decimals: 0, unitHint: "缅元", region: "东南亚与南亚" },

    // 拉美与独联体新兴市场
    { code: "BRL", name: "巴西雷亚尔", nameEn: "Brazilian Real", symbol: "R$", flag: "🇧🇷", decimals: 2, unitHint: "雷亚尔", region: "拉美与欧亚新兴" },
    { code: "RUB", name: "俄罗斯卢布", nameEn: "Russian Ruble", symbol: "₽", flag: "🇷🇺", decimals: 2, unitHint: "卢布", region: "拉美与欧亚新兴" },
    { code: "MXN", name: "墨西哥比索", nameEn: "Mexican Peso", symbol: "MX$", flag: "🇲🇽", decimals: 2, unitHint: "比索", region: "拉美与欧亚新兴" },
    { code: "CLP", name: "智利比索", nameEn: "Chilean Peso", symbol: "CL$", flag: "🇨🇱", decimals: 0, unitHint: "比索", region: "拉美与欧亚新兴" },
    { code: "COP", name: "哥伦比亚比索", nameEn: "Colombian Peso", symbol: "CO$", flag: "🇨🇴", decimals: 0, unitHint: "比索", region: "拉美与欧亚新兴" },
    { code: "ARS", name: "阿根廷比索", nameEn: "Argentine Peso", symbol: "AR$", flag: "🇦🇷", decimals: 1, unitHint: "比索", region: "拉美与欧亚新兴" },
    { code: "PEN", name: "秘鲁索尔", nameEn: "Peruvian Sol", symbol: "S/", flag: "🇵🇪", decimals: 2, unitHint: "索尔", region: "拉美与欧亚新兴" },
    { code: "KZT", name: "哈萨克斯坦坚戈", nameEn: "Kazakhstani Tenge", symbol: "₸", flag: "🇰🇿", decimals: 1, unitHint: "坚戈", region: "拉美与欧亚新兴" },
    { code: "TRY", name: "土耳其里拉", nameEn: "Turkish Lira", symbol: "₺", flag: "🇹🇷", decimals: 2, unitHint: "里拉", region: "拉美与欧亚新兴" },

    // 日韩港澳台与中东非
    { code: "KRW", name: "韩元", nameEn: "South Korean Won", symbol: "₩", flag: "🇰🇷", decimals: 0, unitHint: "韩元", region: "亚太与中东" },
    { code: "TWD", name: "新台币", nameEn: "New Taiwan Dollar", symbol: "NT$", flag: "🇹🇼", decimals: 2, unitHint: "台币", region: "亚太与中东" },
    { code: "MOP", name: "澳门元", nameEn: "Macanese Pataca", symbol: "MOP$", flag: "🇲🇴", decimals: 2, unitHint: "澳元", region: "亚太与中东" },
    { code: "AED", name: "阿联酋迪拉姆", nameEn: "UAE Dirham", symbol: "AED", flag: "🇦🇪", decimals: 2, unitHint: "迪拉姆", region: "亚太与中东" },
    { code: "SAR", name: "沙特里亚尔", nameEn: "Saudi Riyal", symbol: "SAR", flag: "🇸🇦", decimals: 2, unitHint: "里亚尔", region: "亚太与中东" },
    { code: "EGP", name: "埃及镑", nameEn: "Egyptian Pound", symbol: "E£", flag: "🇪🇬", decimals: 2, unitHint: "埃镑", region: "亚太与中东" },
    { code: "ZAR", name: "南非兰特", nameEn: "South African Rand", symbol: "R", flag: "🇿🇦", decimals: 2, unitHint: "兰特", region: "亚太与中东" },

    // 欧美澳加其他发达市场
    { code: "AUD", name: "澳大利亚元", nameEn: "Australian Dollar", symbol: "A$", flag: "🇦🇺", decimals: 2, unitHint: "澳元", region: "欧美澳加" },
    { code: "CAD", name: "加拿大元", nameEn: "Canadian Dollar", symbol: "C$", flag: "🇨🇦", decimals: 2, unitHint: "加元", region: "欧美澳加" },
    { code: "CHF", name: "瑞士法郎", nameEn: "Swiss Franc", symbol: "CHF", flag: "🇨🇭", decimals: 2, unitHint: "瑞郎", region: "欧美澳加" },
    { code: "NZD", name: "新西兰元", nameEn: "New Zealand Dollar", symbol: "NZ$", flag: "🇳🇿", decimals: 2, unitHint: "纽元", region: "欧美澳加" },
    { code: "PLN", name: "波兰兹罗提", nameEn: "Polish Zloty", symbol: "zł", flag: "🇵🇱", decimals: 2, unitHint: "兹罗提", region: "欧美澳加" },
    { code: "SEK", name: "瑞典克朗", nameEn: "Swedish Krona", symbol: "kr", flag: "🇸🇪", decimals: 2, unitHint: "克朗", region: "欧美澳加" },
    { code: "NOK", name: "挪威克朗", nameEn: "Norwegian Krone", symbol: "kr", flag: "🇳🇴", decimals: 2, unitHint: "克朗", region: "欧美澳加" },
    { code: "DKK", name: "丹麦克朗", nameEn: "Danish Krone", symbol: "kr", flag: "🇩🇰", decimals: 2, unitHint: "克朗", region: "欧美澳加" }
  ];

  const DEFAULT_FAVORITES = [
    "CNY", "USD", "VND", "IDR", "MYR", "PHP", "SGD",
    "GBP", "EUR", "HKD", "JPY", "THB", "INR", "BRL", "RUB"
  ];

  const SCENE_PRESETS = [
    {
      id: "custom",
      label: "我的自选",
      codes: null // uses user saved favorites
    },
    {
      id: "emerging8",
      label: "新兴八国",
      codes: ["CNY", "USD", "VND", "IDR", "MYR", "PHP", "SGD", "INR", "BRL", "RUB"]
    },
    {
      id: "sea",
      label: "东南亚",
      codes: ["CNY", "USD", "VND", "IDR", "MYR", "PHP", "SGD", "THB"]
    },
    {
      id: "major",
      label: "欧美日港",
      codes: ["CNY", "USD", "GBP", "EUR", "HKD", "JPY", "AUD", "CAD", "CHF"]
    }
  ];

  const CURRENCY_MAP = {};
  for (const item of CURRENCY_CATALOG) {
    CURRENCY_MAP[item.code] = item;
  }

  const exported = {
    BASELINE_META,
    BASELINE_USD_RATES,
    CURRENCY_CATALOG,
    CURRENCY_MAP,
    DEFAULT_FAVORITES,
    SCENE_PRESETS
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.FXCatalog = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
