"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ITax, TaxInput } from "@/lib/taxes/interface";

// Impuestos de la empresa de la sesión (catálogo del módulo products). Por ahora solo el dueño crea y edita;
// el back lo valida. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/products", type: "layout" } as const;

export async function fetchTaxes(args: { search?: string; active?: boolean } = {}) {
  return runAction(() => apiRequest<ITax[]>("GET", "/tenant/taxes", { query: args }));
}

export async function findTaxById(id: string) {
  return runAction(() => apiRequest<ITax>("GET", `/tenant/taxes/${pathId(id)}`));
}

export async function createTax(data: TaxInput) {
  return runAction(() => apiRequest<ITax>("POST", "/tenant/taxes", { body: { ...data } }), revalidate);
}

export async function updateTax(id: string, data: TaxInput) {
  return runAction(() => apiRequest<ITax>("PATCH", `/tenant/taxes/${pathId(id)}`, { body: { ...data } }), revalidate);
}
