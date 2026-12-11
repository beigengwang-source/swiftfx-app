// 极速汇率 (SwiftFX) v2.2 — Main Application Controller
// Features:
//  • Dedicated Calculator Formula & Input Display Screen (with Parentheses & % support)
//  • Hold-to-Float Drag-and-Drop Currency Reordering (iOS Touch + macOS Mouse)
//  • Direct 1-Tap Delete Currency on Main Page with Undo
//  • Multi-Device Screen Profile & Scale Engine (iPhone 15-18 Std/Pro/Pro Max, iPhone Duo Fold/Unfold, Mac)
//  • Live Fluctuating Multi-Source FX Sync + Offline Cache

(function () {
  const STORAGE_KEYS = {
    STATE: "swiftfx_state_v2",
    LEGACY_STATE: "swiftfx_state_v1",
    RATES: "swiftfx_rates_v1",
    HIDE_IOS_TIP: "swiftfx_hide_ios_tip_v1",
    DEVICE_SETUP_DONE: "swiftfx_device_setup_done_v1"
  };

  const DEVICE_PROFILES = [
    {
      id: "auto",
      title: "✨ 智能自动识别（推荐）",
      desc: "自动识别当前屏幕宽高比，支持 iPhone Duo 折叠与展开动态切换"
    },
    {
      id: "iph_promax",
      title: "📱 iPhone 15 ~ 18 Pro Max / Plus 版",
      desc: "适配 6.7\"–6.9\" 大屏比例（430–440pt 宽），按键舒展易单手点按"
    },
    {
      id: "iph_std_pro",
      title: "📱 iPhone 15 ~ 18 标准版 / Pro 版",
      desc: "适配 6.1\"–6.3\" 黄金机身（390–402pt 宽），紧凑高屏效同屏多看"
    },
    {
      id: "iph_duo",
      title: "📖 iPhone Duo（折叠外屏 + 展开内屏）",
      desc: "外屏紧凑单栏，展开内屏自动切换为左汇率、右计算器双栏模式"
    },
    {
      id: "mac_desktop",
      title: "💻 Mac 电脑端（桌面窗口 / 菜单栏）",
      desc: "宽屏左右分栏工作台，支持物理键盘、括号算式与快捷键"
    }
  ];

  const SCALE_OPTIONS = [
    { value: 0.92, label: "紧凑 92%" },
    { value: 1.0, label: "标准 100%" },
    { value: 1.07, label: "舒适 107%" },
    { value: 1.14, label: "大字 114%" }
  ];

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

  const state = {
    favorites: DEFAULT_FAVORITES.slice(),
    appliedPresetTag: "custom",
    activeCode: "CNY",
    expression: "100",
    lastFormulaHistory: "",
    ansValue: 100,
    freshSelect: true,
    rateMode: "live",
    lockedRates: {},
    theme: "auto",
    deviceProfile: "auto",
    uiScale: 1.0,
    keypadCollapsed: false,
    liveUsdRates: Object.assign({}, BASELINE_USD_RATES),
    prevUsdRates: Object.assign({}, BASELINE_USD_RATES),
    rateDeltas: {},
    lastUpdated: BASELINE_META.updatedAt,
    rateSource: BASELINE_META.source,
    isOnlineSync: false,
    isSyncing: false,
    lastSyncAttemptMs: 0,
    editingLockCode: null,
    lastDeleted: null // { code, index }
  };

  const els = {};
  const rateListeners = [];

  function cacheDom() {
    els.statusDot = document.getElementById("statusDot");
    els.statusText = document.getElementById("statusText");
    els.refreshBtn = document.getElementById("refreshBtn");
    els.refreshIcon = document.getElementById("refreshIcon");
    els.copyAllBtn = document.getElementById("copyAllBtn");
    els.manageBtn = document.getElementById("manageBtn");
    els.deviceScaleBtn = document.getElementById("deviceScaleBtn");
    els.themeBtn = document.getElementById("themeBtn");
    els.presetTabs = document.getElementById("presetTabs");
    els.modeLiveBtn = document.getElementById("modeLiveBtn");
    els.modeLockedBtn = document.getElementById("modeLockedBtn");
    els.iosInstallTip = document.getElementById("iosInstallTip");
    els.closeIosTipBtn = document.getElementById("closeIosTipBtn");
    els.currencyListWrap = document.getElementById("currencyListWrap");
    els.currencyCountText = document.getElementById("currencyCountText");
    els.currencyList = document.getElementById("currencyList");
    els.openManageFooterBtn = document.getElementById("openManageFooterBtn");
    els.openLockFooterBtn = document.getElementById("openLockFooterBtn");

    // Dedicated Calculator Display & Keypad
    els.keypadPanel = document.getElementById("keypadPanel");
    els.calcScreen = document.getElementById("calcScreen");
    els.calcActiveTag = document.getElementById("calcActiveTag");
    els.calcExprLine = document.getElementById("calcExprLine");
    els.calcMagBadge = document.getElementById("calcMagBadge");
    els.calcValueLine = document.getElementById("calcValueLine");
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
    els.closeLockModal = document.getElementById("closeLockModal");
    els.lockTargetSelect = document.getElementById("lockTargetSelect");
    els.lockAnchorSelect = document.getElementById("lockAnchorSelect");
    els.lockRateInput = document.getElementById("lockRateInput");
    els.lockLiveHint = document.getElementById("lockLiveHint");
    els.saveLockBtn = document.getElementById("saveLockBtn");
    els.clearLockBtn = document.getElementById("clearLockBtn");

    // Device & Display Scale Modal
    els.deviceModal = document.getElementById("deviceModal");
    els.closeDeviceModal = document.getElementById("closeDeviceModal");
    els.detectedScreenInfo = document.getElementById("detectedScreenInfo");
    els.deviceOptionList = document.getElementById("deviceOptionList");
    els.scalePillList = document.getElementById("scalePillList");
    els.confirmDeviceModalBtn = document.getElementById("confirmDeviceModalBtn");
  }

  // Persistence
  function loadPersisted() {
    try {
      const raw =
        localStorage.getItem(STORAGE_KEYS.STATE) ||
        localStorage.getItem(STORAGE_KEYS.LEGACY_STATE) ||
        "null";
      const savedState = JSON.parse(raw);
      if (savedState && typeof savedState === "object") {
        if (Array.isArray(savedState.favorites) && savedState.favorites.length >= 2) {
          const valid = savedState.favorites.filter((c) => Boolean(CURRENCY_MAP[c]));
          if (valid.length >= 2) state.favorites = valid;
        }
        if (savedState.appliedPresetTag) state.appliedPresetTag = savedState.appliedPresetTag;
        if (savedState.activeCode && CURRENCY_MAP[savedState.activeCode]) {
          state.activeCode = savedState.activeCode;
        }
        if (!state.favorites.includes(state.activeCode)) {
          state.activeCode = state.favorites[0];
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
        if (savedState.deviceProfile) state.deviceProfile = savedState.deviceProfile;
        if (typeof savedState.uiScale === "number" && savedState.uiScale >= 0.8 && savedState.uiScale <= 1.3) {
          state.uiScale = savedState.uiScale;
        }
      }

      const savedRates = JSON.parse(localStorage.getItem(STORAGE_KEYS.RATES) || "null");
      if (savedRates && savedRates.usdRates && typeof savedRates.usdRates === "object") {
        state.liveUsdRates = Object.assign({}, BASELINE_USD_RATES, savedRates.usdRates);
        state.prevUsdRates = Object.assign({}, state.liveUsdRates);
        state.lastUpdated = savedRates.updatedAt || state.lastUpdated;
        state.rateSource = savedRates.source || "本地离线缓存";
        state.isOnlineSync = Boolean(savedRates.isLive);
      }
    } catch (_) {}
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEYS.STATE,
        JSON.stringify({
          favorites: state.favorites,
          appliedPresetTag: state.appliedPresetTag,
          activeCode: state.activeCode,
          expression: state.expression,
          rateMode: state.rateMode,
          lockedRates: state.lockedRates,
          theme: state.theme,
          deviceProfile: state.deviceProfile,
          uiScale: state.uiScale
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

  // =========================================================================
  // Multi-Device Screen Profile & Scale Adaptation (iPhone 15-18, Duo, Mac)
  // =========================================================================

  function detectHardwareProfile() {
    const w = window.innerWidth || 393;
    const h = window.innerHeight || 852;
    const ua = navigator.userAgent || "";
    const isMacNative = Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeFX);
    const isIOS = /iPhone|iPad|iPod/i.test(ua);

    if (isMacNative || (!isIOS && w >= 880)) {
      return { profile: "mac_desktop", label: `Mac 桌面端 (${w}×${h})` };
    }
    // Foldable inner display aspect ratio (~580-860pt wide, nearly square)
    if (w >= 560 && w <= 880 && w / Math.max(h, 1) > 0.62) {
      return { profile: "iph_duo", label: `iPhone Duo 展开内屏态 (${w}×${h})` };
    }
    if (w >= 424) {
      return { profile: "iph_promax", label: `iPhone Pro Max / Plus 大屏 (${w}×${h})` };
    }
    return { profile: "iph_std_pro", label: `iPhone 标准版 / Pro 版 (${w}×${h})` };
  }

  function applyDeviceAndScale() {
    const detected = detectHardwareProfile();
    const resolvedProfile = state.deviceProfile === "auto" ? detected.profile : state.deviceProfile;
    document.documentElement.setAttribute("data-device", resolvedProfile);
    document.documentElement.style.setProperty("--ui-scale", String(state.uiScale));
  }

  function openDeviceModal() {
    renderDeviceModal();
    els.deviceModal.classList.remove("hidden");
  }

  function renderDeviceModal() {
    const detected = detectHardwareProfile();
    els.detectedScreenInfo.innerHTML = `当前实时视口：<strong>${detected.label}</strong> · 当前缩放：<strong>${Math.round(state.uiScale * 100)}%</strong>`;

    els.deviceOptionList.innerHTML = DEVICE_PROFILES.map((p) => {
      const isAct = state.deviceProfile === p.id;
      return `
        <button class="device-option ${isAct ? "active" : ""}" data-dev-profile="${p.id}" type="button">
          <div>
            <div style="font-weight:700;font-size:0.84rem;color:var(--text-primary)">${p.title}</div>
            <div style="font-size:0.71rem;color:var(--text-secondary);margin-top:2px">${p.desc}</div>
          </div>
          <span style="font-size:1rem;color:var(--accent);font-weight:800">${isAct ? "✓" : ""}</span>
        </button>
      `;
    }).join("");

    els.scalePillList.innerHTML = SCALE_OPTIONS.map((s) => {
      const isAct = Math.abs(state.uiScale - s.value) < 0.01;
      return `<button class="scale-pill ${isAct ? "active" : ""}" data-ui-scale="${s.value}" type="button">${s.label}</button>`;
    }).join("");
  }

  function checkFirstTimeMobileSetup() {
    const ua = navigator.userAgent || "";
    const isMobile = /iPhone|iPad|iPod|Android/i.test(ua);
    const isMacNative = Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeFX);
    const alreadyDone = localStorage.getItem(STORAGE_KEYS.DEVICE_SETUP_DONE) === "1";

    if (isMobile && !isMacNative && !alreadyDone) {
      // Pre-match hardware profile nicely and offer 1-tap confirmation on first mobile scan/install!
      const det = detectHardwareProfile();
      state.deviceProfile = det.profile;
      applyDeviceAndScale();
      setTimeout(() => {
        openDeviceModal();
      }, 350);
    }
  }

  // Theme Management (Dynamically syncs iOS <meta name="theme-color"> & top safe-area background so Dynamic Island top edge is 100% pure crisp HD with zero iOS status-bar blur!)
  function applyTheme() {
    let resolved = state.theme;
    if (resolved === "auto") {
      resolved = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    document.documentElement.setAttribute("data-theme", resolved);
    const headerPureColor = resolved === "dark" ? "#0b1120" : "#ffffff";
    document.documentElement.style.backgroundColor = headerPureColor;
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m) => {
      m.removeAttribute("media");
      m.setAttribute("content", headerPureColor);
    });
    const iconMap = { auto: "🌓", light: "☀️", dark: "🌙" };
    if (els.themeBtn) {
      els.themeBtn.textContent = iconMap[state.theme] || "🌓";
    }
  }

  function cycleTheme() {
    const order = ["auto", "dark", "light"];
    const next = order[(order.indexOf(state.theme) + 1) % order.length];
    state.theme = next;
    applyTheme();
    saveState();
    const names = { auto: "跟随系统深浅色", dark: "深色模式", light: "浅色模式" };
    showToast(`已切换为${names[next]}`);
  }

  // Native macOS URLSession Bridge Support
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

  async function fetchWithTimeout(url, timeoutMs) {
    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeFX) {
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
    if (!manual && now - state.lastSyncAttemptMs < 8000) return;

    state.isSyncing = true;
    state.lastSyncAttemptMs = now;
    renderStatusBar();

    const sources = [
      {
        name: "盘中实时汇率",
        url: "https://api.coinbase.com/v2/exchange-rates?currency=USD",
        extract: (json) => json && json.data && json.data.rates
      },
      {
        name: "全球公开汇率",
        url: "https://open.er-api.com/v6/latest/USD",
        extract: (json) => json && json.rates
      },
      {
        name: "CDN镜像源",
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
          if (Object.keys(deltas).length > 0) state.rateDeltas = deltas;
          state.lastUpdated = new Date().toISOString();
          state.rateSource = src.name;
          state.isOnlineSync = true;
          saveRatesCache(true);
          succeeded = true;
          break;
        }
      } catch (_) {}
    }

    state.isSyncing = false;
    if (!succeeded) {
      state.isOnlineSync = false;
      if (manual) showToast("离线或弱网状态，已使用最近缓存汇率");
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
      return `${hh}:${mi}`;
    }
    return `${mm}-${dd} ${hh}:${mi}`;
  }

  function getEffectiveRates() {
    return buildEffectiveUsdRates(state.liveUsdRates, state.lockedRates, state.rateMode);
  }

  function getActiveEvaluatedAmount() {
    const res = evaluateExpression(state.expression, { ansValue: state.ansValue });
    return res.ok ? res.value : 0;
  }

  // =========================================================================
  // Rendering Status Bar, Presets, Currency Cards & Dedicated Calc Display
  // =========================================================================

  function renderStatusBar() {
    if (!els.statusDot || !els.statusText) return;
    els.statusDot.className = "status-dot";
    if (state.isSyncing) {
      els.statusDot.classList.add("loading");
      els.refreshIcon.classList.add("spin");
      els.statusText.textContent = "正在联网同步波动汇率…";
      return;
    }
    els.refreshIcon.classList.remove("spin");
    const timeStr = formatTimeShort(state.lastUpdated);
    const lockCount = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;

    if (state.rateMode === "locked" && lockCount > 0) {
      els.statusText.textContent = `已锁 ${lockCount} 项结算汇率 · 市场源 ${timeStr}`;
      return;
    }

    if (state.isOnlineSync && navigator.onLine !== false) {
      els.statusText.textContent = `${state.rateSource} · ${timeStr} 已更新`;
    } else {
      els.statusDot.classList.add("offline");
      els.statusText.textContent = `离线缓存 · 上次 ${timeStr}`;
    }
  }

  function renderPresetsAndMode() {
    const templates = [
      { id: "default15", label: "常用15国", codes: DEFAULT_FAVORITES },
      ...SCENE_PRESETS.filter((p) => Array.isArray(p.codes))
    ];
    els.presetTabs.innerHTML = templates
      .map((p) => {
        const isAct = state.appliedPresetTag === p.id;
        return `<button class="preset-tab ${isAct ? "active" : ""}" data-apply-template="${p.id}" title="一键载入${p.label}列表（载入后仍可自由增删和拖拽调序）">${p.label}</button>`;
      })
      .join("");

    const lockCount = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;
    els.modeLiveBtn.className = `mode-btn ${state.rateMode === "live" ? "active" : ""}`;
    els.modeLockedBtn.className = `mode-btn ${state.rateMode === "locked" ? "locked-active" : ""}`;
    els.modeLockedBtn.textContent = lockCount > 0 ? `🔒结算(${lockCount})` : "🔒结算价";
  }

  function renderCalcDisplayScreen() {
    const baseCode = state.activeCode;
    const meta = CURRENCY_MAP[baseCode] || CURRENCY_MAP.CNY;
    const evaluated = getActiveEvaluatedAmount();
    const exprHasOp = hasOperator(state.expression);

    els.calcActiveTag.innerHTML = `${meta.flag} <strong>${meta.code}</strong> ${meta.name} · 输入中`;

    if (exprHasOp) {
      els.calcExprLine.textContent = `${prettifyExpression(state.expression)} =`;
    } else if (state.lastFormulaHistory) {
      els.calcExprLine.textContent = `过程: ${state.lastFormulaHistory}`;
    } else {
      els.calcExprLine.textContent = `输入: ${prettifyExpression(state.expression)}（支持括号与 + − × ÷ %）`;
    }

    const displayVal = !exprHasOp && !state.freshSelect
      ? formatRawTypingDisplay(state.expression)
      : formatCurrencyAmount(evaluated, meta);

    els.calcValueLine.textContent = `${meta.symbol} ${displayVal}`;

    // Dynamic font sizing so ultra-long numbers never clip
    const len = els.calcValueLine.textContent.length;
    els.calcValueLine.style.fontSize = len > 18 ? "1.05rem" : len > 14 ? "1.22rem" : "1.42rem";

    const cnMag = formatChineseMagnitude(evaluated, meta.unitHint);
    if (cnMag) {
      els.calcMagBadge.textContent = cnMag;
      els.calcMagBadge.classList.remove("hidden");
    } else {
      els.calcMagBadge.classList.add("hidden");
    }

    // Auto-scroll formula & value lines to the right end
    requestAnimationFrame(() => {
      els.calcExprLine.scrollLeft = els.calcExprLine.scrollWidth;
      els.calcValueLine.scrollLeft = els.calcValueLine.scrollWidth;
    });
  }

  function renderCurrencyList() {
    // Ensure activeCode is inside favorites
    if (!state.favorites.includes(state.activeCode)) {
      state.activeCode = state.favorites[0] || "CNY";
    }

    const visibleCodes = state.favorites;
    const effectiveRates = getEffectiveRates();
    const baseCode = state.activeCode;
    const baseAmount = getActiveEvaluatedAmount();
    const exprHasOp = hasOperator(state.expression);
    const canDelete = visibleCodes.length > 2;

    if (els.currencyCountText) {
      els.currencyCountText.textContent = `当前显示 ${visibleCodes.length} 国`;
    }

    els.currencyList.innerHTML = visibleCodes
      .map((code) => {
        const meta = CURRENCY_MAP[code];
        if (!meta) return "";
        const isActive = code === baseCode;
        const convertedVal = isActive
          ? baseAmount
          : convertCurrency(baseAmount, baseCode, code, effectiveRates);

        const displayAmount =
          isActive && !exprHasOp && !state.freshSelect
            ? formatRawTypingDisplay(state.expression)
            : formatCurrencyAmount(convertedVal, meta);

        const cnMag = formatChineseMagnitude(convertedVal, meta.unitHint);
        const unitRate = getUnitRate(baseCode, code, effectiveRates);
        const lockCfg = state.lockedRates[code];
        const isLockedRow = state.rateMode === "locked" && lockCfg && lockCfg.enabled && lockCfg.rate > 0;

        let diffBadge = "";
        if (isLockedRow) {
          const liveUnit = getUnitRate(baseCode, code, state.liveUsdRates);
          if (liveUnit > 0 && code !== baseCode) {
            const diffPct = ((unitRate - liveUnit) / liveUnit) * 100;
            if (Math.abs(diffPct) >= 0.01) {
              diffBadge = ` (${diffPct > 0 ? "+" : ""}${diffPct.toFixed(1)}%)`;
            }
          }
        }

        const delta = state.rateDeltas[code];
        const deltaHtml =
          !isLockedRow && delta === 1
            ? `<span class="delta-up">▲</span>`
            : !isLockedRow && delta === -1
            ? `<span class="delta-down">▼</span>`
            : "";

        const rateLine = isActive
          ? `1 USD = ${formatRateNumber(effectiveRates[code])} ${code}`
          : `1 ${baseCode} = ${formatRateNumber(unitRate)} ${code}${diffBadge}`;

        return `
          <div class="currency-card ${isActive ? "active" : ""}" data-code="${code}">
            <div class="card-left">
              <span class="drag-handle" data-drag-handle="${code}" title="按住上下浮动拖动调整顺序">⠿</span>
              <div class="flag-badge">${meta.flag}</div>
              <div class="currency-meta">
                <div class="code-row">
                  <span class="currency-code">${meta.code}</span>
                  <span class="currency-name">${meta.name}</span>
                  ${isActive ? `<span class="base-pill">输入</span>` : ""}
                  ${isLockedRow ? `<span class="lock-pill">锁价</span>` : ""}
                </div>
                <div class="rate-sub">
                  <span class="rate-sub-text">${rateLine}</span>
                  ${deltaHtml}
                  <button class="rate-lock-trigger" data-lock-code="${code}" title="锁定 ${code} 结算汇率">⚙︎</button>
                </div>
              </div>
            </div>
            <div class="card-right-group">
              <div class="card-right">
                <div class="amount-row">
                  <span class="currency-symbol">${meta.symbol}</span>
                  <span class="currency-amount">${displayAmount}</span>
                </div>
                <div class="sub-right-row">
                  ${cnMag ? `<span class="cn-magnitude">${cnMag}</span>` : ""}
                  <button class="copy-mini-btn" data-copy-code="${code}" data-copy-val="${convertedVal}" title="复制金额">复制</button>
                </div>
              </div>
              ${
                canDelete
                  ? `<button class="card-delete-btn" data-del-code="${code}" title="从页面删掉 ${meta.name} (${meta.code})">✕</button>`
                  : ""
              }
            </div>
          </div>
        `;
      })
      .join("");

    renderCalcDisplayScreen();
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

  function renderAll() {
    renderStatusBar();
    renderPresetsAndMode();
    renderCurrencyList();
    for (const fn of rateListeners) {
      try { fn(); } catch (_) {}
    }
  }

  // =========================================================================
  // Direct Delete Currency on Main Page + 1-Tap Undo
  // =========================================================================

  function deleteCurrencyFromPage(code) {
    if (state.favorites.length <= 2) {
      showToast("页面至少需保留 2 个币种");
      return;
    }
    const idx = state.favorites.indexOf(code);
    if (idx < 0) return;

    const meta = CURRENCY_MAP[code];
    state.lastDeleted = { code, index: idx };
    state.favorites.splice(idx, 1);
    state.appliedPresetTag = "custom";

    if (state.activeCode === code) {
      state.activeCode = state.favorites[Math.min(idx, state.favorites.length - 1)] || state.favorites[0];
    }

    saveState();
    renderAll();

    showToast(`已删掉 ${meta ? meta.flag + " " + meta.name : code}`, {
      actionText: "撤销",
      onAction: () => {
        if (!state.lastDeleted) return;
        const { code: c, index: i } = state.lastDeleted;
        if (!state.favorites.includes(c)) {
          state.favorites.splice(Math.min(i, state.favorites.length), 0, c);
          saveState();
          renderAll();
          showToast(`已恢复 ${c}`);
        }
        state.lastDeleted = null;
      }
    });
  }

  // =========================================================================
  // Smooth Hold-to-Float Drag-and-Drop Reordering (iOS Touch & macOS Mouse)
  // =========================================================================

  function initFloatingDragReorder() {
    let dragCtx = null;
    let holdTimer = null;

    function clearHoldTimer() {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    }

    function beginFloatingDrag(card, pointerEvent) {
      const rect = card.getBoundingClientRect();
      const code = card.getAttribute("data-code");

      const placeholder = document.createElement("div");
      placeholder.className = "currency-card-placeholder";
      placeholder.style.height = `${rect.height}px`;
      card.parentNode.insertBefore(placeholder, card);

      card.classList.add("dragging-floating");
      card.style.width = `${rect.width}px`;
      card.style.height = `${rect.height}px`;
      card.style.left = `${rect.left}px`;
      card.style.top = `${rect.top}px`;

      if (navigator.vibrate) {
        try { navigator.vibrate(14); } catch (_) {}
      }

      dragCtx = {
        active: true,
        code,
        card,
        placeholder,
        offsetX: pointerEvent.clientX - rect.left,
        offsetY: pointerEvent.clientY - rect.top
      };
    }

    els.currencyList.addEventListener("pointerdown", (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      // Ignore interactive action buttons inside card
      if (e.target.closest("button")) return;

      const card = e.target.closest(".currency-card[data-code]");
      if (!card || state.favorites.length < 2) return;

      const onHandle = Boolean(e.target.closest("[data-drag-handle]"));
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;

      if (onHandle) {
        e.preventDefault();
        try { card.setPointerCapture(pointerId); } catch (_) {}
        beginFloatingDrag(card, e);
      } else {
        // Long press anywhere on card (260ms) floats the card for dragging
        dragCtx = {
          active: false,
          pendingCard: card,
          startX,
          startY,
          pointerId
        };
        holdTimer = setTimeout(() => {
          if (dragCtx && !dragCtx.active && dragCtx.pendingCard === card) {
            beginFloatingDrag(card, { clientX: dragCtx.lastX ?? startX, clientY: dragCtx.lastY ?? startY });
          }
        }, 260);
      }
    });

    window.addEventListener(
      "pointermove",
      (e) => {
        if (!dragCtx) return;

        if (!dragCtx.active) {
          dragCtx.lastX = e.clientX;
          dragCtx.lastY = e.clientY;
          const dist = Math.hypot(e.clientX - dragCtx.startX, e.clientY - dragCtx.startY);
          // On mouse drag, trigger immediately after 8px; on touch scroll, cancel hold if scrolling fast
          if (e.pointerType === "mouse" && dist > 8) {
            clearHoldTimer();
            beginFloatingDrag(dragCtx.pendingCard, e);
          } else if (dist > 10) {
            clearHoldTimer();
            dragCtx = null;
          }
          return;
        }

        e.preventDefault();
        const { card, placeholder, offsetX, offsetY } = dragCtx;
        const nextLeft = e.clientX - offsetX;
        const nextTop = e.clientY - offsetY;
        card.style.left = `${nextLeft}px`;
        card.style.top = `${nextTop}px`;

        // Auto-scroll container when dragging near top or bottom edge
        const wrapRect = els.currencyListWrap.getBoundingClientRect();
        if (e.clientY < wrapRect.top + 48) {
          els.currencyListWrap.scrollTop -= 10;
        } else if (e.clientY > wrapRect.bottom - 48) {
          els.currencyListWrap.scrollTop += 10;
        }

        // 2D hit-test against sibling cards (works on both 1-column mobile & 2-column Mac desktop)
        const siblings = Array.from(els.currencyList.querySelectorAll(".currency-card:not(.dragging-floating)"));
        let closestCard = null;
        let insertAfter = false;
        let minDist = Infinity;

        for (const sib of siblings) {
          const r = sib.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          const d = Math.hypot(e.clientX - cx, e.clientY - cy);
          if (d < minDist) {
            minDist = d;
            closestCard = sib;
            insertAfter = e.clientY > cy || (Math.abs(e.clientY - cy) < r.height * 0.28 && e.clientX > cx);
          }
        }

        if (closestCard && minDist < 220) {
          if (insertAfter) {
            closestCard.parentNode.insertBefore(placeholder, closestCard.nextSibling);
          } else {
            closestCard.parentNode.insertBefore(placeholder, closestCard);
          }
        }
      },
      { passive: false }
    );

    function finishDrag() {
      clearHoldTimer();
      if (!dragCtx) return;
      if (!dragCtx.active) {
        dragCtx = null;
        return;
      }

      const { card, placeholder } = dragCtx;
      dragCtx = null;
      // Prevent accidental click selection right after dropping
      window.__swiftfxJustDraggedAt = Date.now();

      placeholder.parentNode.insertBefore(card, placeholder);
      placeholder.remove();
      card.classList.remove("dragging-floating");
      card.style.width = "";
      card.style.height = "";
      card.style.left = "";
      card.style.top = "";

      // Commit new DOM order to state.favorites
      const newOrder = Array.from(els.currencyList.querySelectorAll(".currency-card[data-code]"))
        .map((el) => el.getAttribute("data-code"))
        .filter((c) => Boolean(CURRENCY_MAP[c]));

      if (newOrder.length >= 2) {
        state.favorites = newOrder;
        state.appliedPresetTag = "custom";
        saveState();
        renderAll();
      }
    }

    window.addEventListener("pointerup", finishDrag);
    window.addEventListener("pointercancel", finishDrag);
  }

  // =========================================================================
  // Switching Currency & Calculator Keypad Input (With Parentheses Support!)
  // =========================================================================

  function selectCurrency(code) {
    if (window.__swiftfxJustDraggedAt && Date.now() - window.__swiftfxJustDraggedAt < 250) {
      return;
    }
    if (!CURRENCY_MAP[code]) return;

    if (code === state.activeCode) {
      if (state.keypadCollapsed) {
        state.keypadCollapsed = false;
        els.keypadPanel.classList.remove("collapsed");
        els.toggleKeypadBtn.textContent = "收起键盘";
      }
      return;
    }

    const effectiveRates = getEffectiveRates();
    const prevAmount = getActiveEvaluatedAmount();
    const converted = convertCurrency(prevAmount, state.activeCode, code, effectiveRates);
    const meta = CURRENCY_MAP[code];

    let nextStr = "0";
    if (Math.abs(converted) >= 1e-8) {
      const dec = meta.decimals === 0 && Math.abs(converted) >= 100 ? 0 : 2;
      nextStr = Number(converted.toFixed(dec)).toString();
    }

    state.activeCode = code;
    state.expression = nextStr;
    state.lastFormulaHistory = "";
    state.freshSelect = true;

    if (state.keypadCollapsed) {
      state.keypadCollapsed = false;
      els.keypadPanel.classList.remove("collapsed");
      els.toggleKeypadBtn.textContent = "收起键盘";
    }

    saveState();
    renderAll();

    requestAnimationFrame(() => {
      const card = els.currencyList.querySelector(`.currency-card[data-code="${code}"]`);
      if (card) card.scrollIntoView({ block: "nearest", behavior: "smooth" });
    });
  }

  function handleKeyInput(key) {
    let expr = state.expression || "0";

    if (key === "C") {
      state.expression = "0";
      state.lastFormulaHistory = "";
      state.freshSelect = false;
      saveState();
      renderCurrencyList();
      return;
    }

    if (key === "BACK") {
      state.freshSelect = false;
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
      const res = evaluateExpression(expr, { ansValue: state.ansValue });
      if (res.ok) {
        const prettyBefore = prettifyExpression(expr);
        const cleanVal = Number(res.value.toFixed(6));
        if (hasOperator(expr)) {
          state.lastFormulaHistory = `${prettyBefore} = ${cleanVal.toLocaleString("en-US")}`;
        }
        state.ansValue = cleanVal;
        state.expression = String(cleanVal);
        state.freshSelect = true;
      } else {
        showToast("算式括号或除数有误，请检查");
      }
      saveState();
      renderCurrencyList();
      return;
    }

    if (key === "(") {
      if (state.freshSelect || expr === "0") {
        state.expression = "(";
        state.freshSelect = false;
      } else {
        state.expression = expr + "(";
      }
      saveState();
      renderCurrencyList();
      return;
    }

    if (key === ")") {
      state.freshSelect = false;
      const opens = (expr.match(/\(/g) || []).length;
      const closes = (expr.match(/\)/g) || []).length;
      if (opens > closes && !/[+\-*/(]$/.test(expr)) {
        state.expression = expr + ")";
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
        state.expression = key === "00" ? "0" : key;
        state.freshSelect = false;
      } else if (expr.length < 32) {
        state.expression = expr + key;
      }
    } else if (isDot) {
      if (state.freshSelect) {
        state.expression = "0.";
        state.freshSelect = false;
      } else {
        const segments = expr.split(/[+\-*/()]/);
        const lastSeg = segments[segments.length - 1] || "";
        if (!lastSeg.includes(".")) {
          state.expression = lastSeg === "" ? expr + "0." : expr + ".";
        }
      }
    } else if (isOperator) {
      state.freshSelect = false;
      const lastCh = expr[expr.length - 1];
      if (["+", "-", "*", "/"].includes(lastCh)) {
        // Allow negative sign right after '('
        state.expression = expr.slice(0, -1) + key;
      } else if (lastCh === "(" && key !== "-") {
        // ignore invalid '* / +' right after '('
      } else if (lastCh === ".") {
        state.expression = expr.slice(0, -1) + key;
      } else {
        state.expression = expr + key;
      }
    } else if (isPercent) {
      state.freshSelect = false;
      const lastCh = expr[expr.length - 1];
      if (/[\d)]/.test(lastCh)) {
        state.expression = expr + "%";
      }
    }

    saveState();
    renderCurrencyList();
  }

  function applyQuickAmount(amountNum) {
    state.expression = String(amountNum);
    state.lastFormulaHistory = "";
    state.freshSelect = true;
    saveState();
    renderCurrencyList();
  }

  // Clipboard & Toast (With Undo Action Support!)
  let toastTimer = null;
  function showToast(msg, opts) {
    if (!els.toast) return;
    els.toast.innerHTML = "";
    const span = document.createElement("span");
    span.textContent = msg;
    els.toast.appendChild(span);

    if (opts && opts.actionText && typeof opts.onAction === "function") {
      const btn = document.createElement("button");
      btn.className = "toast-undo-btn";
      btn.type = "button";
      btn.textContent = opts.actionText;
      btn.addEventListener("click", () => {
        els.toast.classList.remove("show");
        opts.onAction();
      });
      els.toast.appendChild(btn);
    }

    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("show");
    }, opts && opts.actionText ? 4200 : 2200);
  }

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
    copyText(formatted.replace(/,/g, ""), `已复制 ${code}: ${formatted}`);
  }

  function copyFullSummary() {
    const visibleCodes = state.favorites;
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

    copyText(lines.join("\n"), "已复制全表换算摘要");
  }

  // Currency Manager Modal
  function openManageModal() {
    els.currencySearchInput.value = "";
    renderCatalogModal("");
    els.manageModal.classList.remove("hidden");
  }

  function renderCatalogModal(query) {
    const q = (query || "").trim().toLowerCase();
    const favSet = new Set(state.favorites);
    let html = "";

    if (!q) {
      html += `<div class="catalog-region-title">当前页面显示的国家（共 ${state.favorites.length} 国 · 也可在主页直接长按拖动或点 ✕ 删除）</div>`;
      state.favorites.forEach((code, idx) => {
        const meta = CURRENCY_MAP[code];
        if (!meta) return;
        html += `
          <div class="catalog-item">
            <div class="catalog-item-left">
              <span style="font-size:1.2rem">${meta.flag}</span>
              <div>
                <div style="font-weight:700;font-size:0.84rem">${meta.code} · ${meta.name}</div>
                <div style="font-size:0.7rem;color:var(--text-muted)">${meta.nameEn} (${meta.symbol})</div>
              </div>
            </div>
            <div class="catalog-item-actions">
              ${idx > 0 ? `<button class="small-btn" data-move-up="${code}">↑</button>` : ""}
              ${idx < state.favorites.length - 1 ? `<button class="small-btn" data-move-down="${code}">↓</button>` : ""}
              ${state.favorites.length > 2 ? `<button class="small-btn danger" data-toggle-fav="${code}">删掉</button>` : ""}
            </div>
          </div>
        `;
      });
    }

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
              <span style="font-size:1.2rem">${meta.flag}</span>
              <div>
                <div style="font-weight:700;font-size:0.84rem">${meta.code} · ${meta.name}</div>
                <div style="font-size:0.7rem;color:var(--text-muted)">1 USD ≈ ${formatRateNumber(state.liveUsdRates[meta.code])} ${meta.code}</div>
              </div>
            </div>
            <div class="catalog-item-actions">
              <button class="small-btn ${inFav ? "danger" : "primary"}" data-toggle-fav="${meta.code}">
                ${inFav ? "删掉" : "＋ 添加"}
              </button>
            </div>
          </div>
        `;
      }
    }

    if (!html) {
      html = `<div style="text-align:center;padding:24px;color:var(--text-muted)">未找到匹配的币种</div>`;
    }
    els.catalogContainer.innerHTML = html;
  }

  // Locked Settlement Rate Modal
  function openLockModal(targetCode) {
    const code = targetCode && CURRENCY_MAP[targetCode] ? targetCode : (state.activeCode === "CNY" ? "VND" : state.activeCode);
    state.editingLockCode = code;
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
    state.lockedRates[target] = { enabled: true, anchor, rate: val };
    state.rateMode = "locked";
    saveState();
    els.lockModal.classList.add("hidden");
    renderAll();
    showToast(`已锁定结算汇率：1 ${anchor} = ${val} ${target}`);
  }

  function clearLockRate() {
    const target = els.lockTargetSelect.value;
    delete state.lockedRates[target];
    const remaining = Object.values(state.lockedRates).filter((x) => x && x.enabled && x.rate > 0).length;
    if (remaining === 0) state.rateMode = "live";
    saveState();
    els.lockModal.classList.add("hidden");
    renderAll();
    showToast(`已解除 ${target} 锁定汇率`);
  }

  function checkIosInstallBanner() {
    const ua = navigator.userAgent || "";
    const isIOS = /iPhone|iPad|iPod/i.test(ua);
    const isStandalone =
      window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);
    const isMacApp = Boolean(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.nativeFX);
    const dismissed = localStorage.getItem(STORAGE_KEYS.HIDE_IOS_TIP) === "1";

    if (isIOS && !isStandalone && !isMacApp && !dismissed) {
      els.iosInstallTip.classList.remove("hidden");
    } else {
      els.iosInstallTip.classList.add("hidden");
    }
  }

  // Event Bindings
  function bindEvents() {
    els.refreshBtn.addEventListener("click", () => fetchLiveRates(true));
    els.copyAllBtn.addEventListener("click", copyFullSummary);
    els.manageBtn.addEventListener("click", openManageModal);
    els.openManageFooterBtn.addEventListener("click", openManageModal);
    els.openLockFooterBtn.addEventListener("click", () => openLockModal());
    els.deviceScaleBtn.addEventListener("click", openDeviceModal);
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
        showToast(`已切换至锁定结算汇率（${lockCount} 项）`);
      }
    });

    // Apply preset template into editable favorites list
    els.presetTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-apply-template]");
      if (!btn) return;
      const tplId = btn.getAttribute("data-apply-template");
      let codes = DEFAULT_FAVORITES.slice();
      if (tplId !== "default15") {
        const found = SCENE_PRESETS.find((p) => p.id === tplId);
        if (found && Array.isArray(found.codes)) codes = found.codes.slice();
      }
      state.favorites = codes;
      state.appliedPresetTag = tplId;
      if (!state.favorites.includes(state.activeCode)) {
        state.activeCode = state.favorites[0];
      }
      saveState();
      renderAll();
      showToast("已载入模板，你仍可自由拖动排序或点 ✕ 删掉不需要的国家");
    });

    els.closeIosTipBtn.addEventListener("click", () => {
      localStorage.setItem(STORAGE_KEYS.HIDE_IOS_TIP, "1");
      els.iosInstallTip.classList.add("hidden");
    });

    // Currency list clicks (Select / Copy / Lock / Direct Delete)
    els.currencyList.addEventListener("click", (e) => {
      const delBtn = e.target.closest("[data-del-code]");
      if (delBtn) {
        e.stopPropagation();
        deleteCurrencyFromPage(delBtn.getAttribute("data-del-code"));
        return;
      }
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

    // Calculator Display & Keypad events
    els.calcScreen.addEventListener("click", (e) => {
      if (e.target.closest("#toggleKeypadBtn")) return;
      if (state.keypadCollapsed) {
        state.keypadCollapsed = false;
        els.keypadPanel.classList.remove("collapsed");
        els.toggleKeypadBtn.textContent = "收起键盘";
      }
    });

    els.toggleKeypadBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      state.keypadCollapsed = !state.keypadCollapsed;
      els.keypadPanel.classList.toggle("collapsed", state.keypadCollapsed);
      els.toggleKeypadBtn.textContent = state.keypadCollapsed ? "展开键盘" : "收起键盘";
    });

    els.keypadPanel.addEventListener("click", (e) => {
      const quickBtn = e.target.closest("[data-quick-amt]");
      if (quickBtn) {
        applyQuickAmount(Number(quickBtn.getAttribute("data-quick-amt")));
        return;
      }
      const keyBtn = e.target.closest("[data-key]");
      if (keyBtn) {
        handleKeyInput(keyBtn.getAttribute("data-key"));
      }
    });

    // Device & Display Scale Modal events
    els.closeDeviceModal.addEventListener("click", () => {
      localStorage.setItem(STORAGE_KEYS.DEVICE_SETUP_DONE, "1");
      els.deviceModal.classList.add("hidden");
    });
    els.confirmDeviceModalBtn.addEventListener("click", () => {
      localStorage.setItem(STORAGE_KEYS.DEVICE_SETUP_DONE, "1");
      els.deviceModal.classList.add("hidden");
      showToast("已保存机型适配与显示比例");
    });
    els.deviceModal.addEventListener("click", (e) => {
      if (e.target === els.deviceModal) {
        localStorage.setItem(STORAGE_KEYS.DEVICE_SETUP_DONE, "1");
        els.deviceModal.classList.add("hidden");
      }
    });
    els.deviceOptionList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-dev-profile]");
      if (!btn) return;
      state.deviceProfile = btn.getAttribute("data-dev-profile");
      applyDeviceAndScale();
      saveState();
      renderDeviceModal();
    });
    els.scalePillList.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-ui-scale]");
      if (!btn) return;
      state.uiScale = Number(btn.getAttribute("data-ui-scale"));
      applyDeviceAndScale();
      saveState();
      renderDeviceModal();
    });

    // Re-evaluate auto foldable / orientation changes live (crucial for iPhone Duo fold/unfold!)
    window.addEventListener("resize", () => {
      if (state.deviceProfile === "auto" || state.deviceProfile === "iph_duo") {
        applyDeviceAndScale();
      }
    });

    // Manage Modal Events
    els.closeManageModal.addEventListener("click", () => els.manageModal.classList.add("hidden"));
    els.manageModal.addEventListener("click", (e) => {
      if (e.target === els.manageModal) els.manageModal.classList.add("hidden");
    });
    els.currencySearchInput.addEventListener("input", (e) => renderCatalogModal(e.target.value));

    els.catalogContainer.addEventListener("click", (e) => {
      const toggleBtn = e.target.closest("[data-toggle-fav]");
      if (toggleBtn) {
        const code = toggleBtn.getAttribute("data-toggle-fav");
        const idx = state.favorites.indexOf(code);
        if (idx >= 0) {
          if (state.favorites.length <= 2) {
            showToast("至少保留 2 个币种");
            return;
          }
          state.favorites.splice(idx, 1);
          if (state.activeCode === code) state.activeCode = state.favorites[0];
        } else {
          state.favorites.push(code);
        }
        state.appliedPresetTag = "custom";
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
          state.favorites[idx] = state.favorites[idx - 1];
          state.favorites[idx - 1] = code;
          state.appliedPresetTag = "custom";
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
          state.favorites[idx] = state.favorites[idx + 1];
          state.favorites[idx + 1] = code;
          state.appliedPresetTag = "custom";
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

    // Physical Keyboard Support (Digits, Operators, Parentheses, Zoom Cmd+/Cmd-/Cmd0)
    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") {
        if (e.key === "Escape") {
          document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
        }
        return;
      }

      if (e.metaKey || e.ctrlKey) {
        const k = e.key.toLowerCase();
        if (k === "r") {
          e.preventDefault();
          fetchLiveRates(true);
        } else if (k === "=" || k === "+") {
          e.preventDefault();
          state.uiScale = Math.min(1.2, Number((state.uiScale + 0.05).toFixed(2)));
          applyDeviceAndScale();
          saveState();
          showToast(`界面比例 ${Math.round(state.uiScale * 100)}%`);
        } else if (k === "-") {
          e.preventDefault();
          state.uiScale = Math.max(0.85, Number((state.uiScale - 0.05).toFixed(2)));
          applyDeviceAndScale();
          saveState();
          showToast(`界面比例 ${Math.round(state.uiScale * 100)}%`);
        } else if (k === "0") {
          e.preventDefault();
          state.uiScale = 1.0;
          applyDeviceAndScale();
          saveState();
          showToast("已恢复 100% 标准显示比例");
        } else if (k === "c") {
          const sel = window.getSelection && String(window.getSelection());
          if (!sel) {
            e.preventDefault();
            copySingleCurrency(state.activeCode, getActiveEvaluatedAmount());
          }
        }
        return;
      }

      if (e.altKey) return;

      // Ignore calculator hotkeys when user is on Tab 2 (Deal Desk)
      const dealWs = document.getElementById("dealWorkspace");
      if (dealWs && !dealWs.classList.contains("view-hidden")) return;

      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        handleKeyInput(e.key);
      } else if (e.key === ".") {
        e.preventDefault();
        handleKeyInput(".");
      } else if (["+", "-", "*", "/", "%", "(", ")"].includes(e.key)) {
        e.preventDefault();
        handleKeyInput(e.key);
      } else if (e.key === "Enter" || e.key === "=") {
        e.preventDefault();
        handleKeyInput("=");
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleKeyInput("BACK");
      } else if (e.key === "Escape" || e.key.toLowerCase() === "c") {
        const anyOpen = Array.from(document.querySelectorAll(".modal-backdrop")).some(
          (m) => !m.classList.contains("hidden")
        );
        if (anyOpen) {
          document.querySelectorAll(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
        } else {
          e.preventDefault();
          handleKeyInput("C");
        }
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const codes = state.favorites;
        const idx = codes.indexOf(state.activeCode);
        if (idx >= 0) {
          const nextIdx = e.key === "ArrowDown" ? (idx + 1) % codes.length : (idx - 1 + codes.length) % codes.length;
          selectCurrency(codes[nextIdx]);
        }
      }
    });

    // Live FX Fluctuation Auto-Refresh Triggers
    window.addEventListener("online", () => {
      showToast("网络已恢复，正在更新实时汇率…");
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

  window.SwiftFXApp = {
    refreshRates: () => fetchLiveRates(true),
    copySummary: () => copyFullSummary(),
    setMacMode: () => {
      document.body.classList.add("is-macos-window");
      applyDeviceAndScale();
    },
    getEffectiveRates: () => getEffectiveRates(),
    getRateMode: () => state.rateMode,
    getLastUpdated: () => state.lastUpdated,
    fetchJson: (url, timeoutMs) => fetchWithTimeout(url, timeoutMs || 6500),
    showToast: (msg, opts) => showToast(msg, opts),
    copyText: (txt, msg) => copyText(txt, msg),
    onRatesUpdated: (fn) => {
      if (typeof fn === "function") rateListeners.push(fn);
    }
  };

  function init() {
    cacheDom();
    loadPersisted();
    applyDeviceAndScale();
    applyTheme();
    checkIosInstallBanner();
    bindEvents();
    initFloatingDragReorder();
    renderAll();
    checkFirstTimeMobileSetup();

    fetchLiveRates(false);
    setInterval(() => {
      if (document.visibilityState === "visible" && navigator.onLine !== false) {
        fetchLiveRates(false);
      }
    }, 5 * 60 * 1000);

    if ("serviceWorker" in navigator && /^https?:$/i.test(window.location.protocol)) {
      navigator.serviceWorker
        .register("./sw.js?v=3.2", { updateViaCache: "none" })
        .then((reg) => {
          reg.update().catch(() => {});
        })
        .catch(() => {});
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
