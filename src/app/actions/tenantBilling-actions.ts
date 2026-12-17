"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { csdBodyFromFormData } from "@/lib/swSapien/csd";
import type {
  CancelCfdiInput,
  ICfdiStamped,
  ICfdiSummary,
  ISwSapienSettings,
  SaveBillingInput,
} from "@/lib/swSapien/interface";

// Configuración de facturación de la empresa desde Ajustes › Timbrado fiscal. La empresa sale de la sesión del
// host (cookie de empresa en apiRequest), nunca de un dato del navegador. Solo el dueño: el back lo valida
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const revalidate = { path: "/tenant/app/settings/billing", type: "page" } as const;

export async function fetchTenantBilling() {
  return runAction(() => apiRequest<ISwSapienSettings | null>("GET", "/tenant/settings/billing"));
}

export async function saveTenantBilling(data: SaveBillingInput) {
  return runAction(
    () => apiRequest<ISwSapienSettings>("PUT", "/tenant/settings/billing", { body: { ...data } }),
    revalidate,
  );
}

export async function testTenantBilling() {
  const res = await runAction(() => apiRequest<unknown>("POST", "/tenant/settings/billing/test"));
  return { ...res, data: undefined };
}

export async function uploadTenantCsd(formData: FormData): Promise<ActionResponse<ISwSapienSettings>> {
  const csd = await csdBodyFromFormData(formData);
  if ("error" in csd) return csd.error;
  return runAction(
    () => apiRequest<ISwSapienSettings>("POST", "/tenant/settings/billing/csd", { body: csd.body }),
    revalidate,
  );
}

// Solo en Pruebas y con CSD cargado; gasta 1 timbre de prueba. Regresa el UUID y el XML timbrado
export async function stampTenantTestCfdi() {
  return runAction(() => apiRequest<ICfdiStamped>("POST", "/tenant/settings/billing/test-stamp"));
}

// Facturas timbradas (sin XML), las más recientes primero
export async function fetchTenantCfdis() {
  return runAction(() => apiRequest<ICfdiSummary[]>("GET", "/tenant/settings/billing/cfdis"));
}

// Solicita la cancelación por UUID con el CSD de la cuenta; motivo 01 exige el folio que sustituye
export async function cancelTenantCfdi(uuid: string, input: CancelCfdiInput) {
  return runAction(
    () =>
      apiRequest<ICfdiSummary>("POST", `${"/tenant/settings/billing/cfdis"}/${pathId(uuid)}/cancel`, {
        body: { motive: input.motive, ...(input.motive === "01" ? { substitution: input.substitution } : {}) },
      }),
    revalidate,
  );
}

