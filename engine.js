// Pure Deterministic FX Math, Standard + Scientific Expression Evaluator & Formatter Engine
// Shared across iOS PWA, macOS Native App, and Automated QA Verification

(function (root) {
  const FUNC_NAMES = new Set(["sqrt", "sin", "cos", "tan", "ln", "log", "exp", "abs"]);

  function normalizeExpression(raw) {
    if (raw == null) return "0";
    let s = String(raw)
      .replace(/,/g, "")
      .replace(/\s+/g, "")
      .replace(/×/g, "*")
      .replace(/[÷／]/g, "/")
      .replace(/[−–—]/g, "-")
      .replace(/√\(/g, "sqrt(")
      .replace(/√(\d+(\.\d+)?)/g, "sqrt($1)")
      .replace(/π/g, "pi");
    return s || "0";
  }

  function hasOperator(raw) {
    const s = normalizeExpression(raw);
    const body = s.startsWith("-") ? s.slice(1) : s;
    return /[+\-*/%^()]|sqrt|sin|cos|tan|ln|log|exp|pi/.test(body);
  }

  function tokenize(expr, ansValue) {
    const rawTokens = [];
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
        rawTokens.push({ type: "num", value: val });
      } else if (/[a-zA-Z]/.test(ch)) {
        let ident = "";
        while (i < n && /[a-zA-Z0-9]/.test(expr[i])) {
          ident += expr[i];
          i++;
        }
        const low = ident.toLowerCase();
        if (FUNC_NAMES.has(low)) {
          rawTokens.push({ type: "func", value: low });
        } else if (low === "pi") {
          rawTokens.push({ type: "num", value: Math.PI });
        } else if (low === "e") {
          rawTokens.push({ type: "num", value: Math.E });
        } else if (low === "ans") {
          rawTokens.push({ type: "num", value: Number.isFinite(ansValue) ? ansValue : 0 });
        } else {
          return null;
        }
      } else if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
        rawTokens.push({ type: "raw_op", value: ch });
        i++;
      } else if (ch === "%") {
        rawTokens.push({ type: "percent" });
        i++;
      } else if (ch === "(") {
        rawTokens.push({ type: "lparen" });
        i++;
      } else if (ch === ")") {
        rawTokens.push({ type: "rparen" });
        i++;
      } else {
        return null;
      }
    }

    // Second pass: insert implicit multiplication (e.g., 2(3+4), (2)(3), 2pi, 2sqrt(9), 50%(2))
    // and distinguish unary minus from binary minus
    const tokens = [];
    for (let k = 0; k < rawTokens.length; k++) {
      const curr = rawTokens[k];
      const prev = tokens[tokens.length - 1];

      const prevIsValueEnd =
        prev && (prev.type === "num" || prev.type === "rparen" || prev.type === "percent");
      const currIsValueStart =
        curr.type === "num" || curr.type === "func" || curr.type === "lparen";

      if (prevIsValueEnd && currIsValueStart) {
        tokens.push({ type: "op", value: "*" });
      }

      if (curr.type === "raw_op") {
        const p = tokens[tokens.length - 1];
        const isUnaryPos =
          !p || p.type === "op" || p.type === "unary_minus" || p.type === "lparen" || p.type === "func";
        if (curr.value === "-" && isUnaryPos) {
          tokens.push({ type: "unary_minus" });
        } else if (curr.value === "+" && isUnaryPos) {
          // Unary plus no-op
        } else {
          tokens.push({ type: "op", value: curr.value });
        }
      } else {
        tokens.push(curr);
      }
    }

    return tokens;
  }

  function applyMathFunc(fnName, x, angleMode) {
    const toRad = angleMode === "rad" ? 1 : Math.PI / 180;
    if (fnName === "sqrt") return x < 0 ? null : Math.sqrt(x);
    if (fnName === "sin") {
      // Snap clean multiples in degree mode (e.g. sin(180) = 0, sin(30) = 0.5)
      if (angleMode !== "rad" && x % 180 === 0) return 0;
      return Math.sin(x * toRad);
    }
    if (fnName === "cos") {
      if (angleMode !== "rad" && Math.abs(x % 180) === 90) return 0;
      return Math.cos(x * toRad);
    }
    if (fnName === "tan") {
      if (angleMode !== "rad" && Math.abs(x % 180) === 90) return null;
      return Math.tan(x * toRad);
    }
    if (fnName === "ln") return x <= 0 ? null : Math.log(x);
    if (fnName === "log") return x <= 0 ? null : Math.log10(x);
    if (fnName === "exp") return Math.exp(x);
    if (fnName === "abs") return Math.abs(x);
    return null;
  }

  function evaluateTokens(tokens, angleMode) {
    if (!tokens || tokens.length === 0) return 0;

    // Trim trailing dangling operators / empty functions / open parens for live typing preview
    const clean = tokens.slice();
    while (
      clean.length > 0 &&
      (clean[clean.length - 1].type === "op" ||
        clean[clean.length - 1].type === "unary_minus" ||
        clean[clean.length - 1].type === "lparen" ||
        clean[clean.length - 1].type === "func")
    ) {
      clean.pop();
    }
    if (clean.length === 0) return 0;

    // Auto-close any unclosed '(' so live preview works while typing inside functions/parentheses
    let openCount = 0;
    for (const t of clean) {
      if (t.type === "lparen") openCount++;
      else if (t.type === "rparen" && openCount > 0) openCount--;
    }
    while (openCount > 0) {
      clean.push({ type: "rparen" });
      openCount--;
    }

    const values = [];
    const ops = [];

    function precedence(op) {
      if (op.type === "func") return 5;
      if (op.type === "op" && op.value === "^") return 4;
      if (op.type === "unary_minus") return 3;
      if (op.type === "op" && (op.value === "*" || op.value === "/")) return 2;
      if (op.type === "op" && (op.value === "+" || op.value === "-")) return 1;
      return 0;
    }

    function isRightAssociative(op) {
      return (op.type === "op" && op.value === "^") || op.type === "unary_minus" || op.type === "func";
    }

    function applyTopOp() {
      const op = ops.pop();
      if (!op) return false;
      if (op.type === "unary_minus") {
        if (values.length < 1) return false;
        values.push(-values.pop());
        return true;
      }
      if (op.type === "func") {
        if (values.length < 1) return false;
        const x = values.pop();
        const r = applyMathFunc(op.value, x, angleMode);
        if (r === null || !Number.isFinite(r)) return false;
        values.push(r);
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
        } else if (op.value === "^") {
          res = Math.pow(a, b);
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
      } else if (t.type === "func" || t.type === "unary_minus") {
        ops.push(t);
      } else if (t.type === "percent") {
        if (values.length < 1) return null;
        const pctVal = values.pop();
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
        if (ops.length > 0 && ops[ops.length - 1].type === "func") {
          if (!applyTopOp()) return null;
        }
      } else if (t.type === "op") {
        while (
          ops.length > 0 &&
          ops[ops.length - 1].type !== "lparen" &&
          (isRightAssociative(t)
            ? precedence(ops[ops.length - 1]) > precedence(t)
            : precedence(ops[ops.length - 1]) >= precedence(t))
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
    return Number(values[0].toPrecision(14));
  }

  function evaluateExpression(raw, options) {
    const angleMode = (options && options.angleMode) || "deg";
    const ansValue = options && Number.isFinite(options.ansValue) ? options.ansValue : 0;
    const norm = normalizeExpression(raw);
    const tokens = tokenize(norm, ansValue);
    if (!tokens) return { ok: false, value: 0, normalized: norm };
    const value = evaluateTokens(tokens, angleMode);
    if (value === null) return { ok: false, value: 0, normalized: norm };
    return { ok: true, value, normalized: norm };
  }

  function buildEffectiveUsdRates(liveUsdRates, lockedRates, mode) {
    const effective = Object.assign({}, liveUsdRates, { USD: 1 });
    if (mode !== "locked" || !lockedRates) {
      return effective;
    }

    for (const [code, cfg] of Object.entries(lockedRates)) {
      if (!cfg || !cfg.enabled || !(cfg.rate > 0)) continue;
      if ((cfg.anchor || "USD") === "USD" && code !== "USD") {
        effective[code] = Number(cfg.rate);
      }
    }

    for (const [code, cfg] of Object.entries(lockedRates)) {
      if (!cfg || !cfg.enabled || !(cfg.rate > 0)) continue;
      const anchor = cfg.anchor || "USD";
      if (anchor !== "USD" && effective[anchor] > 0) {
        if (code === "USD") {
          effective[anchor] = 1 / Number(cfg.rate);
        } else {
          effective[code] = effective[anchor] * Number(cfg.rate);
        }
      }
    }

    return effective;
  }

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

  function getUnitRate(fromCode, toCode, effectiveUsdRates) {
    return convertCurrency(1, fromCode, toCode, effectiveUsdRates);
  }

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

  function formatChineseMagnitude(value, unitHint) {
    if (!Number.isFinite(value)) return "";
    const abs = Math.abs(value);
    if (abs < 10000) return "";
    const sign = value < 0 ? "-" : "";
    const suffix = unitHint || "";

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

  function prettifyExpression(raw) {
    if (!raw) return "0";
    return String(raw)
      .replace(/sqrt\(/gi, "√(")
      .replace(/\bpi\b/gi, "π")
      .replace(/\*/g, " × ")
      .replace(/\//g, " ÷ ")
      .replace(/-/g, " − ")
      .replace(/\+/g, " + ")
      .replace(/(^|[^\d.])(\d+)(\.\d*)?/g, function (match, prefix, intPart, decPart) {
        const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
        return prefix + formattedInt + (decPart || "");
      })
      .replace(/\(\s+−\s+/g, "(−")
      .replace(/^\s*−\s+/, "−")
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
