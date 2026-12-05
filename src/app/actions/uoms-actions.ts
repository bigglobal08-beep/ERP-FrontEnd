"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { IUom, UomCategory, UomInput } from "@/lib/uoms/interface";

// Unidades de medida de la empresa de la sesión (catálogo del módulo products). Por ahora solo el dueño
// crea y edita; el back lo valida. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/products", type: "layout" } as const;

export async function fetchUoms(args: { search?: string; active?: boolean; category?: UomCategory } = {}) {
  return runAction(() => apiRequest<IUom[]>("GET", "/tenant/uoms", { query: args }));
}

export async function findUomById(id: string) {
  return runAction(() => apiRequest<IUom>("GET", `/tenant/uoms/${pathId(id)}`));
}

export async function createUom(data: UomInput) {
  return runAction(() => apiRequest<IUom>("POST", "/tenant/uoms", { body: { ...data } }), revalidate);
}

export async function updateUom(id: string, data: UomInput) {
  return runAction(() => apiRequest<IUom>("PATCH", `/tenant/uoms/${pathId(id)}`, { body: { ...data } }), revalidate);
}
