/**
 * Turns raw game strings into display text.
 *
 * Game strings carry colour tokens, conditionals and formulas. We keep two
 * tiny markers for the UI (`<n>` number, `<k>` keyword) and drop the rest.
 * A value that cannot be resolved becomes `—`: we never guess a number.
 */
export type Resolve = (token: string) => number | string | null;

const FUNCS: Record<string, (...a: number[]) => number> = {
  min: Math.min,
  max: Math.max,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  abs: Math.abs,
  pow: Math.pow,
  gettotalaffixbonus: () => 1,
};

/** Small, safe expression evaluator. Returns NaN for anything it does not know. */
export function evaluate(src: string, ident: (name: string, args: number[] | null) => number): number {
  const tokens = src.match(/"[^"]*"|\d+\.?\d*(?:e-?\d+)?|\.\d+|[A-Za-z_][\w.#]*|==|!=|<=|>=|&&|\|\||[-+*/()?:<>,!%]/gi) ?? [];
  let i = 0;
  const peek = () => tokens[i];
  const eat = (t: string) => (tokens[i] === t ? (i++, true) : false);

  function ternary(): number {
    const c = binary(0);
    if (!eat("?")) return c;
    const a = ternary();
    if (!eat(":")) return NaN;
    const b = ternary();
    return Number.isNaN(c) ? NaN : c ? a : b;
  }
  const LEVELS = [["||"], ["&&"], ["==", "!=", "<", ">", "<=", ">="], ["+", "-"], ["*", "/", "%"]];
  function binary(level: number): number {
    if (level === LEVELS.length) return unary();
    let left = binary(level + 1);
    while (LEVELS[level].includes(peek())) {
      const op = tokens[i++];
      const right = binary(level + 1);
      left = apply(op, left, right);
    }
    return left;
  }
  function apply(op: string, a: number, b: number): number {
    switch (op) {
      case "+": return a + b;
      case "-": return a - b;
      case "*": return a * b;
      case "/": return a / b;
      case "%": return a % b;
      case "<": return +(a < b);
      case ">": return +(a > b);
      case "<=": return +(a <= b);
      case ">=": return +(a >= b);
      case "==": return +(a === b);
      case "!=": return +(a !== b);
      case "&&": return +(!!a && !!b);
      default: return +(!!a || !!b);
    }
  }
  function unary(): number {
    if (eat("-")) return -unary();
    if (eat("+")) return unary();
    if (eat("!")) return +!unary();
    return primary();
  }
  function primary(): number {
    const t = tokens[i++];
    if (t === undefined) return NaN;
    if (t === "(") {
      const v = ternary();
      return eat(")") ? v : NaN;
    }
    if (/^[\d.]/.test(t)) return parseFloat(t);
    if (/^[A-Za-z_]/.test(t)) {
      if (eat("(")) {
        const args: number[] = [];
        if (!eat(")")) {
          do args.push(ternary());
          while (eat(","));
          if (!eat(")")) return NaN;
        }
        const fn = FUNCS[t.toLowerCase()];
        return fn ? fn(...args) : ident(t, args);
      }
      return ident(t, null);
    }
    return NaN;
  }
  const v = ternary();
  return i >= tokens.length ? v : NaN;
}

function formatNumber(v: number, decimals: number | null) {
  const r = decimals === null ? Math.round(v * 100) / 100 : +v.toFixed(decimals);
  return r.toLocaleString("en-US", { maximumFractionDigits: decimals ?? 2 });
}

/** `[expr|fmt|]` → formatted value. `fmt` looks like `1%x`, `%+`, `x%`, `~`, `0`. */
function formatBracket(body: string, resolve: Resolve): string {
  const [src, fmt = "", tail = ""] = body.split("|");
  // A few strings carry their "*100" after the format instead of inside the expression.
  const expr = /^\*\s*\d+$/.test(tail.trim()) ? `(${src})${tail.trim()}` : src;
  const only = expr.trim().replace(/^\{(.+)\}$/, "$1");
  const direct = resolve(only);
  const decimals = /\d/.exec(fmt)?.[0];
  const pct = fmt.includes("%");
  const suffix = (pct ? "%" : "") + (fmt.includes("x") ? "[x]" : fmt.includes("+") ? "[+]" : "");
  if (typeof direct === "string" && !/^-?[\d.]+–/.test(direct)) return direct + (direct.includes("%") ? "" : suffix);
  let isRange: [number, number] | null = null;
  const value = (mode: 0 | 1) =>
    evaluate(expr.replace(/[{}]/g, ""), (name) => {
      if (name === "WEAPON_PCT") return 100;
      const v = resolve(name);
      if (typeof v === "string") {
        const m = /^(-?[\d.,]+)–(-?[\d.,]+)$/.exec(v);
        if (m) {
          isRange = [0, 0];
          return parseFloat(m[mode + 1].replace(/,/g, ""));
        }
        return NaN;
      }
      return v ?? NaN;
    });
  const weapon = expr.includes("WEAPON_PCT");
  const lo = typeof direct === "number" ? direct : value(0);
  if (Number.isNaN(lo)) return "—" + suffix;
  const d = decimals === undefined ? null : +decimals;
  const end = weapon ? "% weapon" : suffix;
  if (isRange) return `${formatNumber(lo, d)}–${formatNumber(value(1), d)}${end}`;
  return formatNumber(lo, d) + end;
}

export function renderGameText(raw: string, resolve: Resolve): string {
  let t = raw.replace(/\r/g, "").replace(/\u00a0/g, " ");
  // Conditionals: keep the "else" branch (nothing special equipped); innermost first.
  for (let n = 0; n < 12 && /\{if:/.test(t); n++) {
    t = t.replace(/\{if:([^}]*)\}((?:(?!\{if:)[\s\S])*?)\{\/if\}/g, (_m, cond: string, body: string) => {
      const [yes, no = ""] = body.split("{else}");
      return cond === "ADVANCED_TOOLTIP" ? yes : no;
    });
  }
  t = t.replace(/\{if:[^}]*\}|\{else\}|\{\/if\}/g, "");
  t = t.replace(/\{icon:bullet[^}]*\}/g, "• ").replace(/\{icon:arrow[^}]*\}/g, "→").replace(/\{icon:[^}]*\}\s?/g, "");
  t = t.replace(/\|4([^|:;]+)[:;]([^|:;.,]+);?/g, "$2");
  // Weapon-scaled damage reads better as a percentage than as an unknown number.
  t = t.replace(/\(?Owner\.Weapon_Damage_Min_Total\s*\+\s*Owner\.Weapon_Damage_Delta_Total\)?/g, "WEAPON_PCT");
  t = t.replace(/\{([^{}]*WEAPON_PCT[^{}]*)\}/g, "[$1]");
  t = t.replace(/\[([^\][]*)\]/g, (_m, body: string) => {
    const s = formatBracket(body.trim(), resolve);
    return `\u0001${s}\u0002`;
  });
  t = t.replace(/\{([^{}]*)\}/g, (m, tok: string) => {
    if (/^\/?(c|u|b|i)([_:].*)?$/.test(tok) || tok.startsWith("/")) return m;
    const v = resolve(tok);
    if (v === null) return "\u0001—\u0002";
    return `\u0001${typeof v === "number" ? formatNumber(v, null) : v}\u0002`;
  });
  t = t.replace(/\{c_(important|highlight|keyword)[^}]*\}([\s\S]*?)\{\/c[^}]*\}/g, (_m, _c, inner) => `<k>${inner}</k>`);
  t = t.replace(/\{[^{}]*\}/g, "").replace(/ ?\(\u0001—[^\u0002]*\u0002\)/g, "");
  t = t.replace(/<k>([^<]*)\u0001([^<]*?)\u0002([^<]*)<\/k>/g, "$1\u0001$2\u0002$3");
  t = t.replace(/\u0001/g, "<n>").replace(/\u0002/g, "</n>").replace(/<k>\s*<\/k>/g, "");
  return t.replace(/%<\/n>%/g, "%</n>").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/ {2,}/g, " ").trim();
}

/** Comparison key that survives accents, punctuation and spacing differences. */
export const looseKey = (s: string) => s.normalize("NFD").replace(/[^A-Za-z0-9]/g, "").toLowerCase();

/** The hash the game uses for names it stores only as numbers. */
export const gameHash = (s: string) => [...s.toLowerCase()].reduce((h, c) => (Math.imul(h, 33) + c.charCodeAt(0)) >>> 0, 0);

export const slugify = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['’‘"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
