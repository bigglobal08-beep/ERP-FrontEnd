"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { ICurrencySettings, IExchangeRate, IExchangeRates } from "@/lib/currency";

const revalidate = { path: "/tenant/app", type: "layout" } as const;

export async function fetchExchangeRates() {
  return runAction(() => apiRequest<IExchangeRates>("GET", "/tenant/exchange-rates"));
}

/** Tipo de cambio para una fecha: el del día o el último anterior. */
export async function fetchExchangeRate(date?: string) {
  return runAction(() => apiRequest<IExchangeRate>("GET", "/tenant/exchange-rates/rate", { query: { date } }));
}

export async function saveExchangeRate(date: string, rate: number) {
  return runAction(() => apiRequest<IExchangeRate>("POST", "/tenant/exchange-rates", { body: { date, rate } }), revalidate);
}

export async function syncBanxico() {
  return runAction(() => apiRequest<{ count: number }>("POST", "/tenant/exchange-rates/sync"), revalidate);
}

export async function fetchCurrencySettings() {
  return runAction(() => apiRequest<ICurrencySettings>("GET", "/tenant/exchange-rates/settings"));
}

export async function saveCurrencySettings(body: { enabled?: boolean; source?: "manual" | "banxico"; banxicoToken?: string | null; allowOverride?: boolean }) {
  return runAction(() => apiRequest<ICurrencySettings>("PATCH", "/tenant/exchange-rates/settings", { body: { ...body } }), revalidate);
}
