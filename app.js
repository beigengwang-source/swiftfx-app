// 极速汇率 (SwiftFX) — Main Application Controller
// Runs identically on iPhone 17 Pro Max (Standalone PWA / Safari) and macOS Native App (WKWebView)

(function () {
  const STORAGE_KEYS = {
    STATE: "swiftfx_state_v1",
    RATES: "swiftfx_rates_v1",
    HIDE_IOS_TIP: "swiftfx_hide_ios_tip_v1"
  };

  const {
    BASELINE_META,
    BASELINE_USD_RATES,
    CURRENCY_CATALOG,
    CURRENCY_MAP,
    DEFAULT_FAVORITES,
    SCENE_PRESETS
  } = window.FXCatalog;

  const {
    hasOperator,
    evaluateExpression,
    buildEffectiveUsdRates,
    convertCurrency,
    getUnitRate,
    formatCurrencyAmount,
    formatRateNumber,
    formatChineseMagnitude,
    prettifyExpression
  } = window.FXEngine;

  // Application State
  const state = {
    favorites: DEFAULT_FAVORITES.slice(),
    presetId: "custom",
    activeCode: "CNY",
    expression: "100",
    freshSelect: true, // next digit starts new input; operator appends to current value
    rateMode: "live", // "live" | "locked"
    lockedRates: {}, // { [code]: { enabled: true, anchor: "CNY"|"USD", rate: number } }
    theme: "auto", // "auto" | "light" | "dark"
    keypadCollapsed: false,
    liveUsdRates: Object.assign({}, BASELINE_USD_RATES),
    prevUsdRates: Object.assign({}, BASELINE_USD_RATES),
    rateDeltas: {}, // { [code]: 1 | -1 }
    lastUpdated: BASELINE_META.updatedAt,
    rateSource: BASELINE_META.source,
    isOnlineSync: false,
    isSyncing: false,
    lastSyncAttemptMs: 0,
    editingLockCode: null
  };

  // DOM References
  const els = {};

  function cacheDom() {
    els.statusDot = document.getElementById("statusDot");
    els.statusText = document.getElementById("statusText");
    els.refreshBtn = document.getElementById("refreshBtn");
    els.refreshIcon = document.getElementById("refreshIcon");
    els.copyAllBtn = document.getElementById("copyAllBtn");
    els.manageBtn = document.getElementById("manageBtn");
    els.themeBtn = document.getElementById("themeBtn");
    els.presetTabs = document.getElementById("presetTabs");
    els.modeLiveBtn = document.getElementById("modeLiveBtn");
    els.modeLockedBtn = document.getElementById("modeLockedBtn");
    els.iosInstallTip = document.getElementById("iosInstallTip");
    els.closeIosTipBtn = document.getElementById("closeIosTipBtn");
    els.currencyList = document.getElementById("currencyList");
    els.openManageFooterBtn = document.getElementById("openManageFooterBtn");
    els.openLockFooterBtn = document.getElementById("openLockFooterBtn");
    els.keypadPanel = document.getElementById("keypadPanel");
    els.activeIndicator = document.getElementById("activeIndicator");
    els.toggleKeypadBtn = document.getElementById("toggleKeypadBtn");
    els.keypadGrid = document.getElementById("keypadGrid");
    els.toast = document.getElementById("toast");

    // Currency Manager Modal
    els.manageModal = document.getElementById("manageModal");
    els.closeManageModal = document.getElementById("closeManageModal");
    els.currencySearchInput = document.getElementById("currencySearchInput");
    els.catalogContainer = document.getElementById("catalogContainer");

    // Lock Rate Modal
    els.lockModal = document.getElementById("lockModal");
    els.lockModalTitle = document.getElementById("lockModalTitle");
    els.closeLockModal = document.getElementById("closeLockModal");
    els.lockTargetSelect = document.getElementById("lockTargetSelect");
    els.lockAnchorSelect = document.getElementById("lockAnchorSelect");
    els.lockRateInput = document.getElementById("lockRateInput");
    els.lockLiveHint = document.getElementById("lockLiveHint");
    els.saveLockBtn = document.getElementById("saveLockBtn");
    els.clearLockBtn = document.getElementById("clearLockBtn");
  }

  // Persistence
  function loadPersisted() {
    try {
      const savedState = JSON.parse(localStorage.getItem(STORAGE_KEYS.STATE) || "null");
      if (savedState && typeof savedState === "object") {
        if (Array.isArray(savedState.favorites) && savedState.favorites.length >= 2) {
          state.favorites = savedState.favorites.filter((c) => Boolean(CURRENCY_MAP[c]));
        }
        if (savedState.presetId) state.presetId = savedState.presetId;
        if (savedState.activeCode && CURRENCY_MAP[savedState.activeCode]) {
          state.activeCode = savedState.activeCode;
        }
        if (typeof savedState.expression === "string" && savedState.expression.length > 0) {
          state.expression = savedState.expression;
        }
        if (savedState.rateMode === "live" || savedState.rateMode === "locked") {
          state.rateMode = savedState.rateMode;
        }
        if (savedState.lockedRates && typeof savedState.lockedRates === "object") {
          state.lockedRates = savedState.lockedRates;
        }
        if (savedState.theme) state.theme = savedState.theme;
      }

      const savedRates = JSON.parse(localStorage.getItem(STORAGE_KEYS.RATES) || "null");
      if (savedRates && savedRates.usdRates && typeof savedRates.usdRates === "object") {
        state.liveUsdRates = Object.assign({}, BASELINE_USD_RATES, savedRates.usdRates);
        state.prevUsdRates = Object.assign({}, state.liveUsdRates);
        state.lastUpdated = savedRates.updatedAt || state.lastUpdated;
        state.rateSource = savedRates.source || "本地离线缓存";
        state.isOnlineSync = Boolean(savedRates.isLive);
      }
    } catch (_) {
      // Ignore malformed storage
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.STATE,
        JSON.stringify({
          favorites: state.favorites,
          presetId: state.presetId,
          activeCode: state.activeCode,
          expression: state.expression,
          rateMode: state.rateMode,
          lockedRates: state.lockedRates,
          theme: state.theme
        })
      );
    } catch (_) {}
  }

  function saveRatesCache(isLive) {
    try {
      localStorage.setItem(
        STORAGE_KEYS.RATES,
        JSON.stringify({
          usdRates: state.liveUsdRates,
          updatedAt: state.lastUpdated,
          source: state.rateSource,
          isLive: Boolean(isLive)
        })
      );
    } catch (_) {}
  }

  // Theme Management
  function applyTheme() {
    let resolved = state.theme;
    if (resolved === "auto") {
      resolved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", resolved);
    const labelMap = { auto: "🌓 自动", light: "☀️ 浅色", dark: "🌙 深色" };
    if (els.themeBtn) {
      els.themeBtn.textContent = labelMap[state.theme] || "🌓";
      els.themeBtn.title = `主题模式：${labelMap[state.theme]}（点击切换）`;
    }
  }

  function cycleTheme() {
    const order = ["auto", "dark", "light"];
    const next = order[(order.indexOf(state.theme) + 1) % order.length];
    state.theme = next;
    applyTheme();
    saveState();
    const names = { auto: "跟随系统深浅色", dark: "深色护眼模式", light: "明亮浅色模式" };
    showToast(`已切换为${names[next]}`);
  }

  // Native macOS URLSession Bridge Support (zero file:// CORS risk in native .app)
  const nativePending = {};
  let nativeReqSeq = 1;
  window.__onNativeFXResponse = function (reqId, ok, bodyStr) {
    const entry = nativePending[reqId];
    if (!entry) return;
    delete nativePending[reqId];
    clearTimeout(entry.timer);
    if (!ok || !bodyStr) {
      entry.reject(new Error("Native fetch failed"));
      return;
    }
    try {
      entry.resolve(JSON.parse(bodyStr));
    } catch (err) {
      entry.reject(err);
    }
  };

  // Live Multi-Source Exchange Rate Sync (Minute-Level Spot + Triple Fallback)
  async function fetchWithTimeout(url, timeoutMs) {
    if (
      window.webkit &&
      window.webkit.messageHandlers &&
      window.webkit.messageHandlers.nativeFX
    ) {
      return new Promise((resolve, reject) => {
        const id = "fx_" + nativeReqSeq++;
        const timer = setTimeout(() => {
          delete nativePending[id];
          reject(new Error("Native timeout"));
        }, timeoutMs);
        nativePending[id] = { resolve, reject, timer };
        window.webkit.messageHandlers.nativeFX.postMessage({ id, url });
      });
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const resp = await fetch(url, {
        signal: ctrl.signal,
        cache: "no-store",
        headers: { Accept: "application/json" }
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }

  function mergeIncomingRates(incomingMap) {
    const updated = Object.assign({}, state.liveUsdRates);
    const deltas = {};
    let validCount = 0;

    for (const item of CURRENCY_CATALOG) {
      const code = item.code;
      if (code === "USD") {
        updated.USD = 1;
        continue;
      }
      const raw = incomingMap[code] ?? incomingMap[code.toLowerCase()];
      const num = Number(raw);
      if (Number.isFinite(num) && num > 0) {
        const oldVal = state.liveUsdRates[code];
        if (oldVal > 0) {
          const pct = ((num - oldVal) / oldVal) * 100;
          if (pct >= 0.005) deltas[code] = 1;
          else if (pct <= -0.005) deltas[code] = -1;
        }
        updated[code] = num;
        validCount++;
      }
    }
    return { updated, deltas, validCount };
  }

  async function fetchLiveRates(manual = false) {
    if (state.isSyncing) return;
    const now = Date.now();
    // Avoid duplicate bursts within 8 seconds on automatic triggers
    if (!manual && now - state.lastSyncAttemptMs < 8000) return;

    state.isSyncing = true;
    state.lastSyncAttemptMs = now;
    renderStatusBar();

    const sources = [
      {
        name: "实时盘中汇率",
        url: "https://api.coinbase.com/v2/exchange-rates?currency=USD",
        extract: (json) => json && json.data && json.data.rates
      },
      {
        name: "全球公开汇率源",
        url: "https://open.er-api.com/v6/latest/USD",
        extract: (json) => json && json.rates
      },
      {
        name: "全球CDN镜像源",
        url: "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json",
        extract: (json) => json && json.usd
      }
    ];

    let succeeded = false;

    for (const src of sources) {
      try {
        const data = await fetchWithTimeout(src.url, 5500);
        const rawMap = src.extract(data);
        if (!rawMap || typeof rawMap !== "object") continue;
        const { updated, deltas, validCount } = mergeIncomingRates(rawMap);
        if (validCount >= 15) {
          state.prevUsdRates = Object.assign({}, state.liveUsdRates);
          state.liveUsdRates = updated;
          if (Object.keys(deltas).length > 0) {
            state.rateDeltas = deltas;
          }
          state.lastUpdated = new Date().toISOString();
          state.rateSource = src.name;
          state.isOnlineSync = true;
          saveRatesCache(true);
          succeeded = true;
          break;
        }
      } catch (_) {
        // Try next failover source automatically
      }
    }

    state.isSyncing = false;
    if (!succeeded) {
      state.isOnlineSync = false;
      if (manual) {
        showToast("当前处于离线或弱网，已使用最近缓存汇率");
      }
    } else if (manual) {
      showToast(`最新汇率已同步（${formatTimeShort(state.lastUpdated)}）`);
    }

    renderAll();
  }

  function formatTimeShort(isoStr) {
    if (!isoStr) return "";
    const d = new Date(isoStr);
    if (Number.isNaN(d.getTime())) return "";
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    const hh = String(d.getHours()).padStart(2, "0");
    const mi = String(d.getMinutes()).padStart(2, "0");
    const today = new Date();
    if (d.toDateString() === today.toDateString()) {
      return `今日 ${hh}:${mi}`;
    }
    return `${mm}-${dd} ${hh}:${mi}`;
  }

  // Active Visible Currency Codes
  function getVisibleCodes() {
    const preset = SCENE_PRESETS.find((p) => p.id === state.presetId);
    let list = preset && Array.isArray(preset.codes) ? preset.codes.slice() : state.favorites.slice();
    if (!list.includes(state.activeCode)) {
      list.unshift(state.activeCode);
    }
    return list;
  }

  function getEffectiveRates() {
    return buildEffectiveUsdRates(state.liveUsdRates, state.lockedRates, state.rateMode);
  }

  function getActiveEvaluatedAmount() {
    const res = evaluateExpression(state.expression);
    return res.ok ? res.value : 0;
  }

  // Rendering
  function renderStatusBar() {
    if (!els.statusDot || !els.statusText) return;
    els.statusDot.className = "status-dot";
    if (state.isSyncing) {
      els.statusDot.classList.add("loading");
      els.refreshIcon.classList.add("spin");
      els.statusText.textContent = "正在联网同步最新波动汇率…";
      return;
    }
    els.refreshIcon.classList.remove("spin");
    const timeStr = formatTimeShort(state.lastUpdated);
    const lockCount = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;

    if (state.rateMode === "locked" && lockCount > 0) {
      els.statusText.textContent = `已启用 ${lockCount} 项锁定结算汇率 · 市场源 ${timeStr}`;
      return;
    }

    if (state.isOnlineSync && navigator.onLine !== false) {
      els.statusText.textContent = `${state.rateSource} · ${timeStr} 已同步`;
    } else {
      els.statusDot.classList.add("offline");
      els.statusText.textContent = `离线缓存可用 · 上次同步 ${timeStr}`;
    }
  }

  function renderPresetsAndMode() {
    els.presetTabs.innerHTML = SCENE_PRESETS.map((p) => {
      const isAct = p.id === state.presetId;
      return `<button class="preset-tab ${isAct ? "active" : ""}" data-preset="${p.id}">${p.label}</button>`;
    }).join("");

    const lockCount = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;
    els.modeLiveBtn.className = `mode-btn ${state.rateMode === "live" ? "active" : ""}`;
    els.modeLockedBtn.className = `mode-btn ${state.rateMode === "locked" ? "locked-active" : ""}`;
    els.modeLockedBtn.textContent = lockCount > 0 ? `🔒 结算价(${lockCount})` : "🔒 结算价";
  }

  function renderCurrencyList() {
    const visibleCodes = getVisibleCodes();
    const effectiveRates = getEffectiveRates();
    const baseCode = state.activeCode;
    const baseAmount = getActiveEvaluatedAmount();
    const exprHasOp = hasOperator(state.expression);

    const html = visibleCodes
      .map((code) => {
        const meta = CURRENCY_MAP[code];
        if (!meta) return "";
        const isActive = code === baseCode;
        const convertedVal = isActive
          ? baseAmount
          : convertCurrency(baseAmount, baseCode, code, effectiveRates);

        const displayAmount = isActive && !exprHasOp && !state.freshSelect
          ? formatRawTypingDisplay(state.expression)
          : formatCurrencyAmount(convertedVal, meta);

        const cnMag = formatChineseMagnitude(convertedVal, meta.unitHint);
        const unitRate = getUnitRate(baseCode, code, effectiveRates);
        const lockCfg = state.lockedRates[code];
        const isLockedRow = state.rateMode === "locked" && lockCfg && lockCfg.enabled && lockCfg.rate > 0;

        // Live spread vs locked rate
        let diffBadge = "";
        if (isLockedRow) {
          const liveUnit = getUnitRate(baseCode, code, state.liveUsdRates);
          if (liveUnit > 0 && code !== baseCode) {
            const diffPct = ((unitRate - liveUnit) / liveUnit) * 100;
            if (Math.abs(diffPct) >= 0.01) {
              const sign = diffPct > 0 ? "+" : "";
              diffBadge = ` · 较实时 ${sign}${diffPct.toFixed(2)}%`;
            }
          }
        }

        const delta = state.rateDeltas[code];
        const deltaHtml =
          !isLockedRow && delta === 1
            ? `<span class="delta-up" title="较上次刷新微升">▲</span>`
            : !isLockedRow && delta === -1
            ? `<span class="delta-down" title="较上次刷新微降">▼</span>`
            : "";

        const rateLine = isActive
          ? `当前输入基准币 · 1 USD = ${formatRateNumber(effectiveRates[code])} ${code}`
          : `1 ${baseCode} = ${formatRateNumber(unitRate)} ${code}${diffBadge}`;

        return `
          <div class="currency-card ${isActive ? "active" : ""}" data-code="${code}">
            <div class="card-left">
              <div class="flag-badge">${meta.flag}</div>
              <div class="currency-meta">
                <div class="code-row">
                  <span class="currency-code">${meta.code}</span>
                  <span class="currency-name">${meta.name}</span>
                  ${isActive ? `<span class="base-pill">输入</span>` : ""}
                  ${isLockedRow ? `<span class="lock-pill">已锁结算价</span>` : ""}
                </div>
                <div class="rate-sub">
                  <span>${rateLine}</span>
                  ${deltaHtml}
                  <button class="rate-lock-trigger" data-lock-code="${code}" title="设置/锁定 ${code} 固定结算汇率">⚙︎</button>
                </div>
              </div>
            </div>
            <div class="card-right">
              ${
                isActive && exprHasOp
                  ? `<div class="expr-preview">${prettifyExpression(state.expression)} =</div>`
                  : ""
              }
              <div class="amount-row">
                <span class="currency-symbol">${meta.symbol}</span>
                <span class="currency-amount">${displayAmount}</span>
              </div>
              <div class="sub-right-row">
                ${cnMag ? `<span class="cn-magnitude">${cnMag}</span>` : ""}
                <button class="copy-mini-btn" data-copy-code="${code}" data-copy-val="${convertedVal}" title="复制 ${meta.code} 金额">复制</button>
              </div>
            </div>
          </div>
        `;
      })
      .join("");

    els.currencyList.innerHTML = html;

    // Update active keypad header indicator
    const activeMeta = CURRENCY_MAP[baseCode];
    if (activeMeta && els.activeIndicator) {
      els.activeIndicator.innerHTML = `<span>${activeMeta.flag} 正在输入 <strong>${activeMeta.code}</strong>（${activeMeta.name}）</span>`;
    }
  }

  function formatRawTypingDisplay(rawExpr) {
    const clean = String(rawExpr).replace(/,/g, "");
    if (!/^-?\d*(\.\d*)?$/.test(clean) || clean === "" || clean === "-") {
      return prettifyExpression(rawExpr);
    }
    const parts = clean.split(".");
    const intPart = parts[0] || "0";
    const sign = intPart.startsWith("-") ? "-" : "";
    const digits = intPart.replace("-", "") || "0";
    const withCommas = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    return parts.length > 1 ? `${sign}${withCommas}.${parts[1]}` : `${sign}${withCommas}`;
  }

  const rateListeners = [];

  function renderAll() {
    renderStatusBar();
    renderPresetsAndMode();
    renderCurrencyList();
    for (const fn of rateListeners) {
      try { fn(); } catch (_) {}
    }
  }

  // Switching Active Currency Row
  function selectCurrency(code) {
    if (!CURRENCY_MAP[code]) return;
    if (code === state.activeCode) {
      // Expand keypad if collapsed on mobile
      if (state.keypadCollapsed) {
        state.keypadCollapsed = false;
        els.keypadPanel.classList.remove("collapsed");
        els.toggleKeypadBtn.textContent = "收起";
      }
      return;
    }

    const effectiveRates = getEffectiveRates();
    const prevAmount = getActiveEvaluatedAmount();
    const converted = convertCurrency(prevAmount, state.activeCode, code, effectiveRates);
    const meta = CURRENCY_MAP[code];

    // Keep clean rounded representation when switching rows
    let nextStr = "0";
    if (Math.abs(converted) >= 1e-8) {
      const dec = meta.decimals === 0 && Math.abs(converted) >= 100 ? 0 : meta.decimals === 0 ? 2 : 2;
      nextStr = Number(converted.toFixed(dec)).toString();
    }

    state.activeCode = code;
    state.expression = nextStr;
    state.freshSelect = true;

    if (state.keypadCollapsed) {
      state.keypadCollapsed = false;
      els.keypadPanel.classList.remove("collapsed");
      els.toggleKeypadBtn.textContent = "收起";
    }

    saveState();
    renderAll();

    // Scroll active card smoothly into view
    requestAnimationFrame(() => {
      const card = els.currencyList.querySelector(`.currency-card[data-code="${code}"]`);
      if (card) card.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  // Keypad & Expression Input Handling
  function handleKeyInput(key) {
    let expr = state.expression || "0";

    if (key === "C") {
      state.expression = "0";
      state.freshSelect = false;
      saveState();
      renderCurrencyList();
      return;
    }

    if (key === "BACK") {
      if (state.freshSelect) {
        state.freshSelect = false;
      }
      if (expr.length <= 1 || (expr.length === 2 && expr.startsWith("-"))) {
        state.expression = "0";
      } else {
        state.expression = expr.slice(0, -1);
      }
      saveState();
      renderCurrencyList();
      return;
    }

    if (key === "=") {
      const res = evaluateExpression(expr);
      if (res.ok) {
        state.expression = String(Number(res.value.toFixed(6)));
        state.freshSelect = true;
      }
      saveState();
      renderCurrencyList();
      return;
    }

    const isDigit = /^\d+$/.test(key);
    const isDot = key === ".";
    const isOperator = ["+", "-", "*", "/"].includes(key);
    const isPercent = key === "%";

    if (isDigit) {
      if (state.freshSelect || expr === "0") {
        // Prevent "00" at start
        state.expression = key === "00" ? "0" : key;
        state.freshSelect = false;
      } else {
        if (expr.length < 22) {
          state.expression = expr + key;
        }
      }
    } else if (isDot) {
      if (state.freshSelect) {
        state.expression = "0.";
        state.freshSelect = false;
      } else {
        // Check last number segment for existing decimal point
        const segments = expr.split(/[+\-*/]/);
        const lastSeg = segments[segments.length - 1] || "";
        if (!lastSeg.includes(".")) {
          state.expression = lastSeg === "" ? expr + "0." : expr + ".";
        }
      }
    } else if (isOperator) {
      state.freshSelect = false;
      const lastCh = expr[expr.length - 1];
      if (["+", "-", "*", "/"].includes(lastCh)) {
        state.expression = expr.slice(0, -1) + key;
      } else if (lastCh === ".") {
        state.expression = expr.slice(0, -1) + key;
      } else {
        state.expression = expr + key;
      }
    } else if (isPercent) {
      state.freshSelect = false;
      const lastCh = expr[expr.length - 1];
      if (/\d/.test(lastCh)) {
        state.expression = expr + "%";
      }
    }

    saveState();
    renderCurrencyList();
  }

  function applyQuickAmount(amountNum) {
    state.expression = String(amountNum);
    state.freshSelect = true;
    saveState();
    renderCurrencyList();
  }

  // Clipboard Copy Utilities
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      }
      showToast(successMsg || "已复制到剪贴板");
    } catch (_) {
      showToast("复制失败，请重试");
    }
  }

  function copySingleCurrency(code, rawVal) {
    const meta = CURRENCY_MAP[code];
    if (!meta) return;
    const formatted = formatCurrencyAmount(Number(rawVal), meta);
    const cleanNum = formatted.replace(/,/g, "");
    copyText(cleanNum, `已复制 ${code}: ${formatted}`);
  }

  function copyFullSummary() {
    const visibleCodes = getVisibleCodes();
    const effectiveRates = getEffectiveRates();
    const baseCode = state.activeCode;
    const baseAmount = getActiveEvaluatedAmount();
    const baseMeta = CURRENCY_MAP[baseCode];
    const timeStr = formatTimeShort(state.lastUpdated);
    const modeLabel = state.rateMode === "locked" ? "锁定结算汇率" : "实时汇率";

    const lines = [
      `【汇率换算】基准: ${baseMeta.symbol}${formatCurrencyAmount(baseAmount, baseMeta)} ${baseCode} (${baseMeta.name})`,
      `口径: ${modeLabel} · 更新于 ${timeStr}`,
      "------------------------"
    ];

    for (const code of visibleCodes) {
      if (code === baseCode) continue;
      const meta = CURRENCY_MAP[code];
      if (!meta) continue;
      const val = convertCurrency(baseAmount, baseCode, code, effectiveRates);
      const cn = formatChineseMagnitude(val, meta.unitHint);
      lines.push(`${meta.flag} ${code} (${meta.name}): ${formatCurrencyAmount(val, meta)}${cn ? `  [${cn}]` : ""}`);
    }

    copyText(lines.join("\n"), "已复制全表换算摘要，可直接粘贴到飞书/表格");
  }

  // Currency Manager Modal (Add / Remove / Reorder / Pin Top)
  function openManageModal() {
    els.currencySearchInput.value = "";
    renderCatalogModal("");
    els.manageModal.classList.remove("hidden");
  }

  function renderCatalogModal(query) {
    const q = (query || "").trim().toLowerCase();
    const favSet = new Set(state.favorites);

    let html = "";

    // Show user's current favorite list order first when no search filter
    if (!q) {
      html += `<div class="catalog-region-title">当前自选币种（共 ${state.favorites.length} 项 · 支持排序与增删）</div>`;
      state.favorites.forEach((code, idx) => {
        const meta = CURRENCY_MAP[code];
        if (!meta) return;
        html += `
          <div class="catalog-item">
            <div class="catalog-item-left">
              <span style="font-size:20px">${meta.flag}</span>
              <div>
                <div style="font-weight:700;font-size:14px">${meta.code} · ${meta.name}</div>
                <div style="font-size:11.5px;color:var(--text-muted)">${meta.nameEn} (${meta.symbol})</div>
              </div>
            </div>
            <div class="catalog-item-actions">
              ${idx > 0 ? `<button class="small-btn" data-move-up="${code}" title="上移">↑</button>` : ""}
              ${idx < state.favorites.length - 1 ? `<button class="small-btn" data-move-down="${code}" title="下移">↓</button>` : ""}
              ${state.favorites.length > 2 ? `<button class="small-btn danger" data-toggle-fav="${code}">移除</button>` : ""}
            </div>
          </div>
        `;
      });
    }

    // Group remaining or matching catalog currencies by region
    const regions = {};
    for (const item of CURRENCY_CATALOG) {
      if (!q && favSet.has(item.code)) continue;
      if (q) {
        const hay = `${item.code} ${item.name} ${item.nameEn} ${item.region}`.toLowerCase();
        if (!hay.includes(q)) continue;
      }
      if (!regions[item.region]) regions[item.region] = [];
      regions[item.region].push(item);
    }

    for (const [regionName, items] of Object.entries(regions)) {
      html += `<div class="catalog-region-title">${regionName}</div>`;
      for (const meta of items) {
        const inFav = favSet.has(meta.code);
        html += `
          <div class="catalog-item">
            <div class="catalog-item-left">
              <span style="font-size:20px">${meta.flag}</span>
              <div>
                <div style="font-weight:700;font-size:14px">${meta.code} · ${meta.name}</div>
                <div style="font-size:11.5px;color:var(--text-muted)">1 USD ≈ ${formatRateNumber(state.liveUsdRates[meta.code])} ${meta.code}</div>
              </div>
            </div>
            <div class="catalog-item-actions">
              <button class="small-btn ${inFav ? "danger" : "primary"}" data-toggle-fav="${meta.code}">
                ${inFav ? "移除" : "+ 添加"}
              </button>
            </div>
          </div>
        `;
      }
    }

    if (!html) {
      html = `<div style="text-align:center;padding:28px;color:var(--text-muted)">未找到匹配的币种</div>`;
    }
    els.catalogContainer.innerHTML = html;
  }

  // Locked Settlement Rate Modal
  function openLockModal(targetCode) {
    const code = targetCode && CURRENCY_MAP[targetCode] ? targetCode : (state.activeCode === "CNY" ? "VND" : state.activeCode);
    state.editingLockCode = code;

    // Populate target select
    els.lockTargetSelect.innerHTML = CURRENCY_CATALOG.map(
      (m) => `<option value="${m.code}" ${m.code === code ? "selected" : ""}>${m.flag} ${m.code} - ${m.name}</option>`
    ).join("");

    syncLockModalFields(code);
    els.lockModal.classList.remove("hidden");
  }

  function syncLockModalFields(code) {
    state.editingLockCode = code;
    const existing = state.lockedRates[code];
    const defaultAnchor = existing && existing.anchor ? existing.anchor : (code === "CNY" ? "USD" : "CNY");

    const anchorCandidates = ["CNY", "USD", "GBP", "EUR", "HKD", "SGD"].filter((a) => a !== code);
    els.lockAnchorSelect.innerHTML = anchorCandidates
      .map((a) => {
        const m = CURRENCY_MAP[a];
        return `<option value="${a}" ${a === defaultAnchor ? "selected" : ""}>1 ${a}（${m.name}）</option>`;
      })
      .join("");

    const anchor = els.lockAnchorSelect.value;
    const liveCross = getUnitRate(anchor, code, state.liveUsdRates);

    if (existing && existing.enabled && existing.anchor === anchor && existing.rate > 0) {
      els.lockRateInput.value = String(existing.rate);
    } else {
      els.lockRateInput.value = liveCross >= 100 ? liveCross.toFixed(2) : liveCross.toPrecision(5);
    }

    updateLockLiveHint();
  }

  function updateLockLiveHint() {
    const target = els.lockTargetSelect.value;
    const anchor = els.lockAnchorSelect.value;
    const liveCross = getUnitRate(anchor, target, state.liveUsdRates);
    const existing = state.lockedRates[target];
    const statusStr =
      existing && existing.enabled
        ? `当前已锁定：1 ${existing.anchor} = ${existing.rate} ${target}`
        : "当前未锁定（使用实时波动汇率）";
    els.lockLiveHint.innerHTML = `实时市场参考：<strong>1 ${anchor} = ${formatRateNumber(liveCross)} ${target}</strong><br>${statusStr}`;
  }

  function saveLockRate() {
    const target = els.lockTargetSelect.value;
    const anchor = els.lockAnchorSelect.value;
    const val = parseFloat(els.lockRateInput.value);
    if (!Number.isFinite(val) || val <= 0) {
      showToast("请输入大于 0 的有效汇率数值");
      return;
    }
    state.lockedRates[target] = {
      enabled: true,
      anchor,
      rate: val
    };
    state.rateMode = "locked";
    saveState();
    els.lockModal.classList.add("hidden");
    renderAll();
    showToast(`已锁定结算汇率：1 ${anchor} = ${val} ${target}`);
  }

  function clearLockRate() {
    const target = els.lockTargetSelect.value;
    if (state.lockedRates[target]) {
      delete state.lockedRates[target];
    }
    const remaining = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;
    if (remaining === 0) {
      state.rateMode = "live";
    }
    saveState();
    els.lockModal.classList.add("hidden");
    renderAll();
    showToast(`已解除 ${target} 锁定汇率，恢复实时汇率`);
  }

  // Toast Helper
  let toastTimer = null;
  function showToast(msg) {
    if (!els.toast) return;
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, 2100);
  }

  // Check if running on iPhone Safari (not yet Added to Home Screen)
  function checkIosInstallBanner() {
    const ua = navigator.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    const isMacApp = Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.macBridge);
    const dismissed = localStorage.getItem(STORAGE_KEYS.HIDE_IOS_TIP) === "1";

    if (isIOS && !isStandalone && !isMacApp && !dismissed) {
      els.iosInstallTip.classList.remove("hidden");
    } else {
      els.iosInstallTip.classList.add("hidden");
    }
  }

  // Event Listeners
  function bindEvents() {
    els.refreshBtn.addEventListener("click", () => fetchLiveRates(true));
    els.copyAllBtn.addEventListener("click", copyFullSummary);
    els.manageBtn.addEventListener("click", openManageModal);
    els.openManageFooterBtn.addEventListener("click", openManageModal);
    els.openLockFooterBtn.addEventListener("click", () => openLockModal());
    els.themeBtn.addEventListener("click", cycleTheme);

    els.modeLiveBtn.addEventListener("click", () => {
      state.rateMode = "live";
      saveState();
      renderAll();
      showToast("已切换至实时市场波动汇率");
    });

    els.modeLockedBtn.addEventListener("click", () => {
      const lockCount = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;
      if (lockCount === 0) {
        openLockModal();
      } else {
        state.rateMode = "locked";
        saveState();
        renderAll();
        showToast(`已切换至锁定结算汇率（共 ${lockCount} 项）`);
      }
    });

    els.presetTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-preset]");
      if (!btn) return;
      state.presetId = btn.getAttribute("data-preset");
      saveState();
      renderAll();
    });

    els.closeIosTipBtn.addEventListener("click", () => {
      localStorage.setItem(STORAGE_KEYS.HIDE_IOS_TIP, "1");
      els.iosInstallTip.classList.add("hidden");
    });

    // Currency list delegation
    els.currencyList.addEventListener("click", (e) => {
      const copyBtn = e.target.closest("[data-copy-code]");
      if (copyBtn) {
        e.stopPropagation();
        copySingleCurrency(copyBtn.getAttribute("data-copy-code"), copyBtn.getAttribute("data-copy-val"));
        return;
      }
      const lockBtn = e.target.closest("[data-lock-code]");
      if (lockBtn) {
        e.stopPropagation();
        openLockModal(lockBtn.getAttribute("data-lock-code"));
        return;
      }
      const card = e.target.closest(".currency-card[data-code]");
      if (card) {
        selectCurrency(card.getAttribute("data-code"));
      }
    });

    // Keypad clicks
    els.keypadGrid.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-key]");
      if (!btn) return;
      handleKeyInput(btn.getAttribute("data-key"));
    });

    document.querySelectorAll("[data-quick-amt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        applyQuickAmount(Number(btn.getAttribute("data-quick-amt")));
      });
    });

    els.toggleKeypadBtn.addEventListener("click", () => {
      state.keypadCollapsed = !state.keypadCollapsed;
      els.keypadPanel.classList.toggle("collapsed", state.keypadCollapsed);
      els.toggleKeypadBtn.textContent = state.keypadCollapsed ? "展开键盘" : "收起";
    });

    // Manage Modal Events
    els.closeManageModal.addEventListener("click", () => els.manageModal.classList.add("hidden"));
    els.manageModal.addEventListener("click", (e) => {
      if (e.target === els.manageModal) els.manageModal.classList.add("hidden");
    });
    els.currencySearchInput.addEventListener("input", (e) => {
      renderCatalogModal(e.target.value);
    });

    els.catalogContainer.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-toggle-fav]");
      if (toggleBtn) {
        const code = toggleBtn.getAttribute("data-toggle-fav");
        const idx = state.favorites.indexOf(code);
        if (idx >= 0) {
          if (state.favorites.length <= 2) {
            showToast("至少保留 2 个自选币种");
            return;
          }
          state.favorites.splice(idx, 1);
          if (state.activeCode === code) state.activeCode = state.favorites[0];
        } else {
          state.favorites.push(code);
          state.presetId = "custom";
        }
        saveState();
        renderCatalogModal(els.currencySearchInput.value);
        renderAll();
        return;
      }

      const upBtn = e.target.closest("[data-move-up]");
      if (upBtn) {
        const code = upBtn.getAttribute("data-move-up");
        const idx = state.favorites.indexOf(code);
        if (idx > 0) {
          const tmp = state.favorites[idx - 1];
          state.favorites[idx - 1] = code;
          state.favorites[idx] = tmp;
          state.presetId = "custom";
          saveState();
          renderCatalogModal(els.currencySearchInput.value);
          renderAll();
        }
        return;
      }

      const downBtn = e.target.closest("[data-move-down]");
      if (downBtn) {
        const code = downBtn.getAttribute("data-move-down");
        const idx = state.favorites.indexOf(code);
        if (idx >= 0 && idx < state.favorites.length - 1) {
          const tmp = state.favorites[idx + 1];
          state.favorites[idx + 1] = code;
          state.favorites[idx] = tmp;
          state.presetId = "custom";
          saveState();
          renderCatalogModal(els.currencySearchInput.value);
          renderAll();
        }
      }
    });

    // Lock Modal Events
    els.closeLockModal.addEventListener("click", () => els.lockModal.classList.add("hidden"));
    els.lockModal.addEventListener("click", (e) => {
      if (e.target === els.lockModal) els.lockModal.classList.add("hidden");
    });
    els.lockTargetSelect.addEventListener("change", (e) => syncLockModalFields(e.target.value));
    els.lockAnchorSelect.addEventListener("change", () => {
      const target = els.lockTargetSelect.value;
      const anchor = els.lockAnchorSelect.value;
      const liveCross = getUnitRate(anchor, target, state.liveUsdRates);
      els.lockRateInput.value = liveCross >= 100 ? liveCross.toFixed(2) : liveCross.toPrecision(5);
      updateLockLiveHint();
    });
    els.saveLockBtn.addEventListener("click", saveLockRate);
    els.clearLockBtn.addEventListener("click", clearLockRate);

    // Physical Keyboard Shortcuts (macOS Desktop & iPad External Keyboard)
    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
        if (e.key === "Escape") {
          els.manageModal.classList.add("hidden");
          els.lockModal.classList.add("hidden");
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "r") {
        e.preventDefault();
        fetchLiveRates(true);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "c") {
        const sel = window.getSelection && String(window.getSelection());
        if (!sel) {
          e.preventDefault();
          copySingleCurrency(state.activeCode, getActiveEvaluatedAmount());
        }
        return;
      }

      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handleKeyInput(e.key);
      } else if (e.key === ".") {
        e.preventDefault();
        handleKeyInput(".");
      } else if (["+", "-", "*", "/", "%"].includes(e.key)) {
        e.preventDefault();
        handleKeyInput(e.key);
      } else if (e.key === "Enter" || e.key === "=") {
        e.preventDefault();
        handleKeyInput("=");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKeyInput("BACK");
      } else if (e.key === "Escape" || e.key.toLowerCase() === "c") {
        if (!els.manageModal.classList.contains("hidden") || !els.lockModal.classList.contains("hidden")) {
          els.manageModal.classList.add("hidden");
          els.lockModal.classList.add("hidden");
        } else {
          e.preventDefault();
          handleKeyInput("C");
        }
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const codes = getVisibleCodes();
        const idx = codes.indexOf(state.activeCode);
        if (idx >= 0) {
          const nextIdx = e.key === "ArrowDown" ? (idx + 1) % codes.length : (idx - 1 + codes.length) % codes.length;
          selectCurrency(codes[nextIdx]);
        }
      }
    });

    // Automatic Network & Foreground Live Sync
    window.addEventListener("online", () => {
      showToast("网络已连接，正在自动更新最新实时汇率…");
      fetchLiveRates(false);
    });
    window.addEventListener("offline", () => {
      state.isOnlineSync = false;
      renderStatusBar();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - state.lastSyncAttemptMs > 60 * 1000) {
        fetchLiveRates(false);
      }
    });
    window.addEventListener("focus", () => {
      if (Date.now() - state.lastSyncAttemptMs > 90 * 1000) {
        fetchLiveRates(false);
      }
    });

    if (window.matchMedia) {
      window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
        if (state.theme === "auto") applyTheme();
      });
    }
  }

  // Expose hooks for macOS native Swift container & Deal-Desk module
  window.SwiftFXApp = {
    refreshRates: () => fetchLiveRates(true),
    copySummary: () => copyFullSummary(),
    setMacMode: () => document.body.classList.add("is-macos-window"),
    getEffectiveRates: () => getEffectiveRates(),
    getRateMode: () => state.rateMode,
    getLastUpdated: () => state.lastUpdated,
    fetchJson: (url, timeoutMs) => fetchWithTimeout(url, timeoutMs || 6500),
    showToast: (msg) => showToast(msg),
    copyText: (txt, msg) => copyText(txt, msg),
    onRatesUpdated: (fn) => {
      if (typeof fn === "function") rateListeners.push(fn);
    }
  };

  // Initialization
  function init() {
    cacheDom();
    loadPersisted();
    applyTheme();
    checkIosInstallBanner();
    bindEvents();
    renderAll();

    // Immediate live rate update when online
    fetchLiveRates(false);

    // Periodic 5-minute background fluctuation sync while app is open
    setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine !== false) {
        fetchLiveRates(false);
      }
    }, 5 * 60 * 1000);

    // Register Offline Service Worker on HTTP/HTTPS (iOS PWA)
    if ("serviceWorker" in navigator && /^https?:$/i.test(window.location.protocol)) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
