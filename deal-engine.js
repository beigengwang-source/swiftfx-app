// 极速汇率 (SwiftFX) — KOL/KOC Deal-Desk ROI Engine & Zero-Code Catalog Hot-Update Port
// Supports: SPU/SKU Settlement Lookup, KOL ROI & Break-Even Math, IndexedDB Storage,
//           Smart Header CSV / Native XLSX / JSON Importer, Manual SPU Add, and AES-256-GCM Encrypted Sync Packs

(function (root) {
  const COUNTRY_CHANNEL_PRESETS = [
    { id: "vn_tk", label: "🇻🇳 越南 TikTok", currency: "VND", platformFeePct: 22, returnCancelPct: 15 },
    { id: "vn_sp", label: "🇻🇳 越南 Shopee", currency: "VND", platformFeePct: 20, returnCancelPct: 12 },
    { id: "id_tk", label: "🇮🇩 印尼 TK/SP", currency: "IDR", platformFeePct: 21, returnCancelPct: 12 },
    { id: "my_sp", label: "🇲🇾 马来 SP/TK", currency: "MYR", platformFeePct: 18, returnCancelPct: 10 },
    { id: "ph_sp", label: "🇵🇭 菲律宾 SP/TK", currency: "PHP", platformFeePct: 19, returnCancelPct: 12 },
    { id: "sg_sp", label: "🇸🇬 新加坡 SP", currency: "SGD", platformFeePct: 16, returnCancelPct: 8 },
    { id: "in_amz", label: "🇮🇳 印度市场", currency: "INR", platformFeePct: 24, returnCancelPct: 14 },
    { id: "br_ml", label: "🇧🇷 巴西市场", currency: "BRL", platformFeePct: 32, returnCancelPct: 12 },
    { id: "ru_oz", label: "🇷🇺 俄罗斯市场", currency: "RUB", platformFeePct: 25, returnCancelPct: 12 },
    { id: "gb_tk", label: "🇬🇧 英国 TikTok", currency: "GBP", platformFeePct: 23, returnCancelPct: 12 },
    { id: "th_tk", label: "🇹🇭 泰国 TK/SP", currency: "THB", platformFeePct: 20, returnCancelPct: 11 }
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

    // Selling price to consumer (local currency is primary; convert cleanly to CNY)
    const priceLocal = Math.max(0, Number(params.priceLocal) || 0);
    const priceCny = priceLocal / cnyToLocal;
    const pricingMultiple = costCny > 0 ? priceCny / costCny : 0;

    // Deductions
    const platformFeePct = clamp(Number(params.platformFeePct) || 0, 0, 95);
    const returnCancelPct = clamp(Number(params.returnCancelPct) || 0, 0, 95);
    const kolCommissionPct = clamp(Number(params.kolCommissionPct) || 0, 0, 95);
    const shippingLocal = Math.max(0, Number(params.shippingLocal) || 0);
    const shippingCny = shippingLocal / cnyToLocal;

    // KOL Fixed Flat Fee (supports Local Currency, USD, or CNY)
    const flatFeeAmount = Math.max(0, Number(params.flatFeeAmount) || 0);
    const flatFeeCurrency = params.flatFeeCurrency || targetCurrency;
    const flatFeeCny = fxEngine.convertCurrency(flatFeeAmount, flatFeeCurrency, "CNY", effectiveUsdRates);
    const flatFeeLocal = flatFeeCny * cnyToLocal;
    const flatFeeUsd = usdToCny > 0 ? flatFeeCny / usdToCny : 0;

    // Free samples cost
    const sampleQty = Math.max(0, Number(params.sampleQty) || 0);
    const sampleCostCny = sampleQty * costCny;
    const sampleCostLocal = sampleCostCny * cnyToLocal;

    // Total upfront fixed investment (Flat fee + free samples)
    const fixedInvestCny = flatFeeCny + sampleCostCny;
    const fixedInvestLocal = fixedInvestCny * cnyToLocal;

    // Per-Net-Completed-Unit Economics (before amortizing fixed flat fee)
    const platFeeUnitCny = priceCny * (platformFeePct / 100) + shippingCny;
    const platFeeUnitLocal = platFeeUnitCny * cnyToLocal;

    const kolCommUnitCny = priceCny * (kolCommissionPct / 100);
    const kolCommUnitLocal = kolCommUnitCny * cnyToLocal;

    const unitMarginCny = priceCny - platFeeUnitCny - kolCommUnitCny - costCny;
    const unitMarginLocal = unitMarginCny * cnyToLocal;
    const unitMarginPct = priceCny > 0 ? (unitMarginCny / priceCny) * 100 : 0;
    const isUnitNegative = unitMarginCny <= 0;

    // Minimum unit break-even selling price (to achieve unitMargin = 0)
    const keepRatio = 1 - (platformFeePct + kolCommissionPct) / 100;
    const minBreakEvenPriceCny = keepRatio > 0.01 ? (costCny + shippingCny) / keepRatio : null;
    const minBreakEvenPriceLocal = minBreakEvenPriceCny !== null ? minBreakEvenPriceCny * cnyToLocal : null;

    // Break-even volume & Break-even Book ROAS
    let breakEvenNetUnits = null;
    let breakEvenGrossUnits = null;
    let breakEvenNetGmvCny = null;
    let breakEvenNetGmvLocal = null;
    let breakEvenBookRoas = null;

    const netRetentionRatio = 1 - returnCancelPct / 100;

    if (!isUnitNegative && netRetentionRatio > 0) {
      if (fixedInvestCny <= 1e-9) {
        breakEvenNetUnits = 0;
        breakEvenGrossUnits = 0;
        breakEvenNetGmvCny = 0;
        breakEvenNetGmvLocal = 0;
        breakEvenBookRoas = kolCommissionPct > 0 ? 100 / kolCommissionPct : 0;
      } else {
        breakEvenNetUnits = Math.ceil(fixedInvestCny / unitMarginCny);
        breakEvenGrossUnits = Math.ceil(breakEvenNetUnits / netRetentionRatio);
        breakEvenNetGmvCny = breakEvenNetUnits * priceCny;
        breakEvenNetGmvLocal = breakEvenNetGmvCny * cnyToLocal;
        const beTotalKolSpendCny = fixedInvestCny + breakEvenNetUnits * kolCommUnitCny;
        breakEvenBookRoas = beTotalKolSpendCny > 0 ? breakEvenNetGmvCny / beTotalKolSpendCny : null;
      }
    }

    // Projected Deal Performance at Estimated Gross Order Volume
    const estGrossOrders = Math.max(0, Number(params.estGrossOrders) || 0);
    const estNetUnits = estGrossOrders * netRetentionRatio;

    const estGrossGmvCny = estGrossOrders * priceCny;
    const estGrossGmvLocal = estGrossGmvCny * cnyToLocal;

    const estNetGmvCny = estNetUnits * priceCny;
    const estNetGmvLocal = estNetGmvCny * cnyToLocal;

    const totalKolVariableCommCny = estNetUnits * kolCommUnitCny;
    const totalKolSpendCny = fixedInvestCny + totalKolVariableCommCny;
    const totalKolSpendLocal = totalKolSpendCny * cnyToLocal;

    // Book Sales ROAS (Net Sales / Total KOL Cost) vs Net Contribution Profit
    const estBookRoas = totalKolSpendCny > 0 ? estNetGmvCny / totalKolSpendCny : null;
    const estGrossBookRoas = totalKolSpendCny > 0 ? estGrossGmvCny / totalKolSpendCny : null;

    const estNetProfitCny = estNetUnits * unitMarginCny - fixedInvestCny;
    const estNetProfitLocal = estNetProfitCny * cnyToLocal;
    const estNetProfitMarginPct = estNetGmvCny > 0 ? (estNetProfitCny / estNetGmvCny) * 100 : 0;
    const estProfitRoiPct = totalKolSpendCny > 0 ? (estNetProfitCny / totalKolSpendCny) * 100 : null;

    // Counter-offer ceiling: max flat fee we can afford at estGrossOrders to break even
    const maxFlatFeeCny = isUnitNegative ? 0 : Math.max(0, estNetUnits * unitMarginCny - sampleCostCny);
    const maxFlatFeeLocal = maxFlatFeeCny * cnyToLocal;
    const maxFlatFeeUsd = usdToCny > 0 ? maxFlatFeeCny / usdToCny : 0;

    // Traffic-light verdict & action guidance
    let verdict = "healthy";
    let verdictTitle = "🟢 测算盈利 · 可推进签约";
    let verdictAdvice = "";

    if (priceLocal <= 0) {
      verdict = "pending";
      verdictTitle = "⚪ 请输入当地成交售价";
      verdictAdvice = "填写粉丝券后到手价与达人报价后，将自动计算保本销量与预计净利。";
    } else if (isUnitNegative) {
      verdict = "loss_unit";
      verdictTitle = "🔴 单件毛利倒挂 · 禁止签约（卖得越多亏得越多）";
      verdictAdvice = `扣平台费(${platformFeePct}%)与达人佣金(${kolCommissionPct}%)后低于结算价！保本最低售价须 ≥ ${fxEngine.formatRateNumber(minBreakEvenPriceLocal)} ${targetCurrency}（¥${minBreakEvenPriceCny ? minBreakEvenPriceCny.toFixed(2) : "--"}）。`;
    } else if (estNetProfitCny < 0) {
      verdict = "loss_volume";
      verdictTitle = "🔴 预计销量不足以覆盖坑位费 · 建议砍价或改纯佣";
      verdictAdvice = `按预估下单 ${estGrossOrders} 件（扣退净成交 ${estNetUnits.toFixed(1)} 件）将净亏 ¥${Math.abs(estNetProfitCny).toFixed(0)}；保本需下单 ≥ ${breakEvenGrossUnits} 件，或将坑位费砍至 ≤ ${fxEngine.formatRateNumber(maxFlatFeeLocal)} ${targetCurrency}（$${maxFlatFeeUsd.toFixed(0)} / ¥${maxFlatFeeCny.toFixed(0)}）。`;
    } else if (estNetProfitMarginPct < 10) {
      verdict = "tight";
      verdictTitle = "🟡 微利紧绷（净利率 < 10%）· 建议加保量条款";
      verdictAdvice = `本单预计微赚 ¥${estNetProfitCny.toFixed(0)}（净利率 ${estNetProfitMarginPct.toFixed(1)}%），抗退货波动较弱；建议压低 15%~25% 坑位费或约定不达 ${breakEvenGrossUnits} 单按比例退费/补发视频。`;
    } else {
      verdict = "healthy";
      verdictTitle = "🟢 测算健康盈利 · 具备安全垫";
      verdictAdvice = `下单 ≥ ${breakEvenGrossUnits} 件即保本（对应保本净销 ROAS ${breakEvenBookRoas !== null ? breakEvenBookRoas.toFixed(2) + "x" : "纯佣首单即赚"}），预估 ${estGrossOrders} 单可净赚 ¥${estNetProfitCny.toFixed(0)}（净利率 ${estNetProfitMarginPct.toFixed(1)}%）。`;
    }

    return {
      ok: true,
      targetCurrency,
      cnyToLocal,
      costCny,
      costLocal,
      priceCny,
      priceLocal,
      pricingMultiple,
      platformFeePct,
      returnCancelPct,
      kolCommissionPct,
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
      totalKolSpendCny,
      totalKolSpendLocal,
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

  // =========================================================================
  // Smart CSV / Native XLSX / JSON / AES-256-GCM Catalog Hot-Update Engine
  // =========================================================================

  function inferProductCategory(name, series) {
    const txt = `${name || ""} ${series || ""}`;
    if (/保护膜|钢化膜|镜头膜|贴膜|防窥膜|高清膜/.test(txt)) return "保护膜";
    if (/手机壳|支架壳|保护壳|磁吸壳|硬壳|皮套/.test(txt)) return "手机壳";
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

    return {
      priceIdx,
      skuIdx,
      nameIdx,
      spuIdx,
      catIdx,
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

    // Seed map from existing catalog if mergeMode === "merge"
    const skuMap = new Map(); // key: skuCode -> { sku, name, series, price, cat, sales }
    let pmSeries = [];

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
    }

    if (importedValidCount === 0 && skuMap.size === 0) {
      throw new Error("未在文件中发现大于 0 的有效人民币结算价记录");
    }

    return rebuildCatalogPayload(Array.from(skuMap.values()), pmSeries, versionLabel || formatTodayVersion(), {
      importedValidCount,
      skippedZeroCount
    });
  }

  function rebuildCatalogPayload(items, pmSeries, versionStr, importMeta) {
    const groups = new Map();
    for (const it of items) {
      const ser = it.series || "未分类系列";
      if (!groups.has(ser)) groups.set(ser, []);
      groups.get(ser).push(it);
    }

    const sortedSeries = Array.from(groups.entries()).sort((a, b) => b[1].length - a[1].length);

    const spuList = [];
    const skus = [];

    sortedSeries.forEach(([serName, list], idx) => {
      const priced = list.map((x) => x.price).filter((p) => p !== null && p > 0).sort((a, b) => a - b);
      const minP = priced.length ? priced[0] : null;
      const maxP = priced.length ? priced[priced.length - 1] : null;
      const medP = priced.length ? priced[Math.floor(priced.length / 2)] : null;
      const rep = list.find((x) => x.price > 0) || list[0];

      spuList.push({
        idx,
        name: serName,
        cat: list[0].cat || "其他配件",
        count: list.length,
        minP,
        maxP,
        medP,
        repSku: rep.sku,
        repPrice: rep.price
      });

      for (const x of list) {
        skus.push([x.sku, x.name, idx, x.price]);
      }
    });

    return {
      schema: "swiftfx-product-pack-v1",
      version: versionStr,
      exportedAt: new Date().toISOString(),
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
    COUNTRY_CHANNEL_PRESETS,
    calculateKolDeal,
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
