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

// Configuración de facturación de una empresa (con la que factura a su cartera de clientes), desde el admin.
// La ficha de la empresa liga companyId con .bind() y le pasa las acciones al formulario
const revalidate = { path: "/app/companies", type: "page" } as const;
const base = (companyId: string) => `/admin/companies-clients/${pathId(companyId)}/billing`;

export async function fetchCompanyBilling(companyId: string) {
  return runAction(() => apiRequest<ISwSapienSettings | null>("GET", base(companyId)));
}

export async function saveCompanyBilling(companyId: string, data: SaveBillingInput) {
  return runAction(
    () => apiRequest<ISwSapienSettings>("PUT", base(companyId), { body: { ...data } }),
    revalidate,
  );
}

export async function testCompanyBilling(companyId: string) {
  const res = await runAction(() => apiRequest<unknown>("POST", `${base(companyId)}/test`));
  return { ...res, data: undefined };
}

export async function uploadCompanyCsd(
  companyId: string,
  formData: FormData,
): Promise<ActionResponse<ISwSapienSettings>> {
  const csd = await csdBodyFromFormData(formData);
  if ("error" in csd) return csd.error;
  return runAction(
    () => apiRequest<ISwSapienSettings>("POST", `${base(companyId)}/csd`, { body: csd.body }),
    revalidate,
  );
}

// Solo en Pruebas y con CSD cargado; gasta 1 timbre de prueba de la cuenta de la empresa
export async function stampCompanyTestCfdi(companyId: string) {
  return runAction(() => apiRequest<ICfdiStamped>("POST", `${base(companyId)}/test-stamp`));
}

export async function fetchCompanyCfdis(companyId: string) {
  return runAction(() => apiRequest<ICfdiSummary[]>("GET", `${base(companyId)}/cfdis`));
}

export async function cancelCompanyCfdi(companyId: string, uuid: string, input: CancelCfdiInput) {
  return runAction(
    () =>
      apiRequest<ICfdiSummary>("POST", `${base(companyId)}/cfdis/${pathId(uuid)}/cancel`, {
        body: { motive: input.motive, ...(input.motive === "01" ? { substitution: input.substitution } : {}) },
      }),
    revalidate,
  );
}

