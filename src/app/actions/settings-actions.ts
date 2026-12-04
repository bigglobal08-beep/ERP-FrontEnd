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

// Configuración de facturación propia de GI Administración (factura el ERP a las empresas)
const revalidate = { path: "/app/settings/billing", type: "page" } as const;

export async function fetchBillingSettings() {
  return runAction(() => apiRequest<ISwSapienSettings | null>("GET", "/admin/settings/billing"));
}

export async function saveBillingSettings(data: SaveBillingInput) {
  return runAction(
    () => apiRequest<ISwSapienSettings>("PUT", "/admin/settings/billing", { body: { ...data } }),
    revalidate,
  );
}

// Pide un token nuevo con lo guardado: no gasta timbres. El token nunca llega al navegador
export async function testBillingConnection() {
  const res = await runAction(() => apiRequest<unknown>("POST", "/admin/settings/billing/test"));
  return { ...res, data: undefined };
}

// Los archivos se mandan al back en base64; el back los sube al proveedor sin guardar la llave
export async function uploadBillingCsd(formData: FormData): Promise<ActionResponse<ISwSapienSettings>> {
  const csd = await csdBodyFromFormData(formData);
  if ("error" in csd) return csd.error;
  return runAction(
    () => apiRequest<ISwSapienSettings>("POST", "/admin/settings/billing/csd", { body: csd.body }),
    revalidate,
  );
}

// Solo en Pruebas y con CSD cargado; gasta 1 timbre de prueba. Regresa el UUID y el XML timbrado
export async function stampTestCfdi() {
  return runAction(() => apiRequest<ICfdiStamped>("POST", "/admin/settings/billing/test-stamp"));
}

// Facturas timbradas (sin XML), las más recientes primero
export async function fetchBillingCfdis() {
  return runAction(() => apiRequest<ICfdiSummary[]>("GET", "/admin/settings/billing/cfdis"));
}

// Solicita la cancelación por UUID con el CSD de la cuenta; motivo 01 exige el folio que sustituye
export async function cancelBillingCfdi(uuid: string, input: CancelCfdiInput) {
  return runAction(
    () =>
      apiRequest<ICfdiSummary>("POST", `${"/admin/settings/billing/cfdis"}/${pathId(uuid)}/cancel`, {
        body: { motive: input.motive, ...(input.motive === "01" ? { substitution: input.substitution } : {}) },
      }),
    revalidate,
  );
}

