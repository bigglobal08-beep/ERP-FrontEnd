/** Multimoneda (dólares) y tipo de cambio de la empresa (GET/PATCH /tenant/exchange-rates/...). */
export type Currency = "MXN" | "USD";
export const CURRENCIES: Currency[] = ["MXN", "USD"];

export interface ICurrencySettings {
  enabled: boolean;
  source: "manual" | "banxico";
  hasBanxicoToken: boolean;
  allowOverride: boolean;
  updatedAt: string | null;
}

export interface IExchangeRate {
  date: string;
  rate: number;
  source: "manual" | "banxico";
  updatedAt?: string;
}

export interface IExchangeRates {
  rates: IExchangeRate[];
  today: IExchangeRate | null;
  settings: ICurrencySettings;
}

/** Importe con su moneda: $1,234.50 (MXN) o $1,234.50 USD. */
export function currencyText(value: number, currency: Currency | string = "MXN"): string {
  const text = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
  return currency === "MXN" ? text : `${text} ${currency}`;
}

/** Convierte un importe entre monedas con el tipo de cambio (pesos por dólar). */
export function convertCurrency(amount: number, from: Currency, to: Currency, rate: number): number {
  if (from === to) return amount;
  return from === "USD" ? amount * rate : amount / rate;
}

/** Tipo de cambio con 4 decimales, como lo publica el DOF (19.9660). */
export const rateText = (rate: number | null | undefined) => (rate ? rate.toFixed(4) : "-");
