// Pure Deterministic FX Math, Expression Evaluator & Formatter Engine
// Shared across iOS PWA, macOS Native App, and Automated QA Verification

(function (root) {
  /**
   * Tokenize and evaluate calculator expressions safely without eval().
   * Supports: +, -, *, /, ×, ÷, −, %, parentheses, decimals, and iOS-style percentage operations:
   *   - "200 - 15%" => 200 - (200 * 0.15) = 170
   *   - "200 + 10%" => 200 + (200 * 0.10) = 220
   *   - "299000 * 85%" => 299000 * 0.85 = 254150
   *   - Trailing incomplete operator ("299000 *") safely evaluates the valid prefix ("299000").
   */
  function normalizeExpression(raw) {
    if (raw == null) return "0";
    let s = String(raw)
      .replace(/,/g, "")
      .replace(/\s+/g, "")
      .replace(/×/g, "*")
      .replace(/[÷／]/g, "/")
      .replace(/[−–—]/g, "-");
    return s || "0";
  }

  function hasOperator(raw) {
    const s = normalizeExpression(raw);
    // Ignore leading unary minus
    const body = s.startsWith("-") ? s.slice(1) : s;
    return /[+\-*/%]/.test(body);
  }

  function tokenize(expr) {
    const tokens = [];
    let i = 0;
    const n = expr.length;

    while (i < n) {
      const ch = expr[i];
      if ((ch >= "0" && ch <= "9") || ch === ".") {
        let numStr = "";
        let dotCount = 0;
        while (i < n && ((expr[i] >= "0" && expr[i] <= "9") || expr[i] === ".")) {
          if (expr[i] === ".") {
            dotCount++;
            if (dotCount > 1) break;
          }
          numStr += expr[i];
          i++;
        }
        const val = numStr === "." ? 0 : parseFloat(numStr);
        if (!Number.isFinite(val)) return null;
        tokens.push({ type: "num", value: val });
      } else if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
        // Detect unary minus at start or after '(' or binary operator
        const prev = tokens[tokens.length - 1];
        if (ch === "-" && (!prev || prev.type === "op" || prev.type === "lparen")) {
          tokens.push({ type: "unary_minus" });
        } else if (ch === "+" && (!prev || prev.type === "op" || prev.type === "lparen")) {
          // Unary plus is a no-op
        } else {
          tokens.push({ type: "op", value: ch });
        }
        i++;
      } else if (ch === "%") {
        tokens.push({ type: "percent" });
        i++;
      } else if (ch === "(") {
        tokens.push({ type: "lparen" });
        i++;
      } else if (ch === ")") {
        tokens.push({ type: "rparen" });
        i++;
      } else {
        // Invalid character
        return null;
      }
    }
    return tokens;
  }

  function evaluateTokens(tokens) {
    if (!tokens || tokens.length === 0) return 0;

    // Trim trailing dangling operators / open parens / unary minus for live typing preview
    const clean = tokens.slice();
    while (
      clean.length > 0 &&
      (clean[clean.length - 1].type === "op" ||
        clean[clean.length - 1].type === "unary_minus" ||
        clean[clean.length - 1].type === "lparen")
    ) {
      clean.pop();
    }
    if (clean.length === 0) return 0;

    const values = [];
    const ops = [];

    function precedence(op) {
      if (op.type === "unary_minus") return 3;
      if (op.type === "op" && (op.value === "*" || op.value === "/")) return 2;
      if (op.type === "op" && (op.value === "+" || op.value === "-")) return 1;
      return 0;
    }

    function applyTopOp() {
      const op = ops.pop();
      if (!op) return false;
      if (op.type === "unary_minus") {
        if (values.length < 1) return false;
        const a = values.pop();
        values.push(-a);
        return true;
      }
      if (op.type === "op") {
        if (values.length < 2) return false;
        const b = values.pop();
        const a = values.pop();
        let res = 0;
        if (op.value === "+") res = a + b;
        else if (op.value === "-") res = a - b;
        else if (op.value === "*") res = a * b;
        else if (op.value === "/") {
          if (b === 0) return false;
          res = a / b;
        }
        if (!Number.isFinite(res)) return false;
        values.push(res);
        return true;
      }
      return false;
    }

    for (let idx = 0; idx < clean.length; idx++) {
      const t = clean[idx];
      if (t.type === "num") {
        values.push(t.value);
      } else if (t.type === "unary_minus") {
        ops.push(t);
      } else if (t.type === "percent") {
        // Apply percentage to top value:
        // If pending operator is + or - and there is a base value beneath, compute base * (pct / 100)
        if (values.length < 1) return null;
        const pctVal = values.pop();
        // Resolve unary minus on the percent value first if present
        let signedPct = pctVal;
        if (ops.length > 0 && ops[ops.length - 1].type === "unary_minus") {
          ops.pop();
          signedPct = -pctVal;
        }
        const topOp = ops[ops.length - 1];
        if (
          topOp &&
          topOp.type === "op" &&
          (topOp.value === "+" || topOp.value === "-") &&
          values.length >= 1
        ) {
          const base = values[values.length - 1];
          values.push(base * (signedPct / 100));
        } else {
          values.push(signedPct / 100);
        }
      } else if (t.type === "lparen") {
        ops.push(t);
      } else if (t.type === "rparen") {
        while (ops.length > 0 && ops[ops.length - 1].type !== "lparen") {
          if (!applyTopOp()) return null;
        }
        if (ops.length > 0 && ops[ops.length - 1].type === "lparen") {
          ops.pop();
        }
      } else if (t.type === "op") {
        while (
          ops.length > 0 &&
          ops[ops.length - 1].type !== "lparen" &&
          precedence(ops[ops.length - 1]) >= precedence(t)
        ) {
          if (!applyTopOp()) return null;
        }
        ops.push(t);
      }
    }

    while (ops.length > 0) {
      if (ops[ops.length - 1].type === "lparen") {
        ops.pop();
        continue;
      }
      if (!applyTopOp()) return null;
    }

    if (values.length !== 1 || !Number.isFinite(values[0])) return null;
    // Eliminate IEEE 754 binary noise like 0.30000000000000004
    return Number(values[0].toPrecision(14));
  }

  function evaluateExpression(raw) {
    const norm = normalizeExpression(raw);
    const tokens = tokenize(norm);
    if (!tokens) return { ok: false, value: 0, normalized: norm };
    const value = evaluateTokens(tokens);
    if (value === null) return { ok: false, value: 0, normalized: norm };
    return { ok: true, value, normalized: norm };
  }

  /**
   * Build effective USD-base rate map combining live rates and user-locked settlement overrides.
   * lockedRates schema:
   *   { [targetCode]: { enabled: true, anchor: "USD" | "CNY" | ..., rate: Number } }
   * Meaning: 1 <anchor> = <rate> <targetCode>
   */
  function buildEffectiveUsdRates(liveUsdRates, lockedRates, mode) {
    const effective = Object.assign({}, liveUsdRates, { USD: 1 });
    if (mode !== "locked" || !lockedRates) {
      return effective;
    }

    // Pass 1: locks anchored directly to USD
    for (const [code, cfg] of Object.entries(lockedRates)) {
      if (!cfg || !cfg.enabled || !(cfg.rate > 0)) continue;
      if ((cfg.anchor || "USD") === "USD" && code !== "USD") {
        effective[code] = Number(cfg.rate);
      }
    }

    // Pass 2: locks anchored to another currency (e.g. 1 CNY = 3600 VND)
    for (const [code, cfg] of Object.entries(lockedRates)) {
      if (!cfg || !cfg.enabled || !(cfg.rate > 0)) continue;
      const anchor = cfg.anchor || "USD";
      if (anchor !== "USD" && effective[anchor] > 0) {
        if (code === "USD") {
          // 1 anchor = rate USD => 1 USD = (1/rate) anchor
          effective[anchor] = 1 / Number(cfg.rate);
        } else {
          effective[code] = effective[anchor] * Number(cfg.rate);
        }
      }
    }

    return effective;
  }

  /**
   * Convert an amount from baseCode to targetCode given effective USD rates.
   */
  function convertCurrency(amount, fromCode, toCode, effectiveUsdRates) {
    if (!Number.isFinite(amount)) return 0;
    if (fromCode === toCode) return amount;
    const fromRate = effectiveUsdRates[fromCode];
    const toRate = effectiveUsdRates[toCode];
    if (!(fromRate > 0) || !(toRate > 0)) return 0;
    if (amount === 0) return 0;
    const inUsd = amount / fromRate;
    return inUsd * toRate;
  }

  /**
   * Compute 1 unit cross-rate: 1 fromCode = ? toCode
   */
  function getUnitRate(fromCode, toCode, effectiveUsdRates) {
    return convertCurrency(1, fromCode, toCode, effectiveUsdRates);
  }

  /**
   * Format currency display value with smart precision and thousands separators.
   */
  function formatCurrencyAmount(value, currencyMeta) {
    if (!Number.isFinite(value)) return "0";
    if (Math.abs(value) < 1e-10) return "0";

    const abs = Math.abs(value);
    const defaultDec = currencyMeta && typeof currencyMeta.decimals === "number" ? currencyMeta.decimals : 2;

    let maxFrac = defaultDec;
    let minFrac = defaultDec;

    if (defaultDec === 0) {
      if (abs >= 100) {
        maxFrac = 0;
        minFrac = 0;
      } else if (abs >= 1) {
        maxFrac = 2;
        minFrac = 0;
      } else if (abs >= 0.01) {
        maxFrac = 4;
        minFrac = 2;
      } else {
        maxFrac = 6;
        minFrac = 2;
      }
    } else if (defaultDec === 1) {
      if (abs >= 100) {
        maxFrac = 1;
        minFrac = 0;
      } else if (abs >= 1) {
        maxFrac = 2;
        minFrac = 2;
      } else {
        maxFrac = 4;
        minFrac = 2;
      }
    } else {
      if (abs >= 1) {
        maxFrac = 2;
        minFrac = 2;
      } else if (abs >= 0.01) {
        maxFrac = 4;
        minFrac = 2;
      } else {
        maxFrac = 6;
        minFrac = 2;
      }
    }

    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: minFrac,
      maximumFractionDigits: maxFrac
    }).format(value);
  }

  /**
   * Format unit exchange rate subtitle cleanly (e.g. 1 CNY = 3,879.38 VND or 1 VND = 0.000258 CNY)
   */
  function formatRateNumber(rate) {
    if (!Number.isFinite(rate) || rate === 0) return "0";
    const abs = Math.abs(rate);
    if (abs >= 1000) {
      return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(rate);
    }
    if (abs >= 1) {
      return new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(rate);
    }
    if (abs >= 0.001) {
      return new Intl.NumberFormat("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 }).format(rate);
    }
    return rate.toPrecision(4);
  }

  /**
   * Anti-zero-counting Chinese magnitude helper for >= 10,000 amounts (especially VND / IDR / KRW / GMV)
   * Examples:
   *   350000 ("盾") => "35 万盾"
   *   2593580 ("盾") => "259.36 万盾"
   *   125000000 ("印尼盾") => "1.25 亿印尼盾"
   */
  function formatChineseMagnitude(value, unitHint) {
    if (!Number.isFinite(value)) return "";
    const abs = Math.abs(value);
    if (abs < 10000) return "";
    const sign = value < 0 ? "-" : "";
    const suffix = unitHint ? ` ${unitHint}` : "";

    if (abs >= 1e12) {
      const wy = abs / 1e12;
      return `${sign}${trimTrailingZeros(wy.toFixed(2))} 万亿${suffix}`;
    }
    if (abs >= 1e8) {
      const yi = abs / 1e8;
      return `${sign}${trimTrailingZeros(yi.toFixed(2))} 亿${suffix}`;
    }
    const wan = abs / 1e4;
    const digits = wan >= 1000 ? 1 : 2;
    return `${sign}${trimTrailingZeros(wan.toFixed(digits))} 万${suffix}`;
  }

  function trimTrailingZeros(numStr) {
    return numStr.replace(/\.00$/, "").replace(/(\.\d)0$/, "$1");
  }

  /**
   * Format expression string nicely with thousands separators on numbers for visual display
   */
  function prettifyExpression(raw) {
    if (!raw) return "0";
    const s = String(raw);
    return s
      .replace(/\*/g, " × ")
      .replace(/\//g, " ÷ ")
      .replace(/(^|[^\d.])(\d+)(\.\d*)?/g, function (match, prefix, intPart, decPart) {
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return prefix + formattedInt + (decPart || "");
      })
      .replace(/\s+/g, " ")
      .trim();
  }

  const exported = {
    normalizeExpression,
    hasOperator,
    evaluateExpression,
    buildEffectiveUsdRates,
    convertCurrency,
    getUnitRate,
    formatCurrencyAmount,
    formatRateNumber,
    formatChineseMagnitude,
    prettifyExpression
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  } else {
    root.FXEngine = exported;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
