export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  /** Approximate reference rate to 1 USD for consolidated multi-currency rollups */
  rateToUsd: number;
}

export const SUPPORTED_CURRENCIES: CurrencyInfo[] = [
  { code: "USD", name: "US Dollar", symbol: "$", rateToUsd: 1.0 },
  { code: "EUR", name: "Euro", symbol: "€", rateToUsd: 1.08 },
  { code: "GBP", name: "British Pound", symbol: "£", rateToUsd: 1.27 },
  { code: "INR", name: "Indian Rupee", symbol: "₹", rateToUsd: 0.012 },
  { code: "CAD", name: "Canadian Dollar", symbol: "CA$", rateToUsd: 0.72 },
  { code: "AUD", name: "Australian Dollar", symbol: "A$", rateToUsd: 0.65 },
  { code: "SGD", name: "Singapore Dollar", symbol: "S$", rateToUsd: 0.74 },
  { code: "AED", name: "UAE Dirham", symbol: "AED", rateToUsd: 0.272 },
  { code: "JPY", name: "Japanese Yen", symbol: "¥", rateToUsd: 0.0066 },
];

const CURRENCY_MAP = new Map(SUPPORTED_CURRENCIES.map((c) => [c.code, c]));

export function isSupportedCurrency(code: string): boolean {
  return CURRENCY_MAP.has(code.toUpperCase());
}

export function formatMoney(cents: number, currency = "USD"): string {
  const code = CURRENCY_MAP.has(currency.toUpperCase())
    ? currency.toUpperCase()
    : "USD";
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: code === "JPY" ? 0 : 2,
      maximumFractionDigits: code === "JPY" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${code} ${amount.toFixed(2)}`;
  }
}

export function convertCents(
  cents: number,
  fromCurrency: string,
  toCurrency: string
): number {
  const from = CURRENCY_MAP.get(fromCurrency.toUpperCase()) ?? CURRENCY_MAP.get("USD")!;
  const to = CURRENCY_MAP.get(toCurrency.toUpperCase()) ?? CURRENCY_MAP.get("USD")!;
  if (from.code === to.code) return cents;
  const usdCents = cents * from.rateToUsd;
  return Math.round(usdCents / to.rateToUsd);
}
