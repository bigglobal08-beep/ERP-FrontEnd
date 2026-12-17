"use server";

import {
  DISABILITY_DOCUMENT_KINDS,
  type DisabilityCategory,
  type DisabilityDischargeInput,
  type DisabilityDocumentKind,
  type DisabilityInput,
  type DisabilitySheetInput,
  type DisabilityStatus,
  type DisabilityUpdate,
  type IDisability,
} from "@/lib/adminEmployees/disabilities";
import { EMPLOYEE_DOC_TYPES, MAX_EMPLOYEE_DOC_BYTES } from "@/lib/adminEmployees/records";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";

// Incapacidades (admin-employees-disabilities): solo RH. Cada cambio responde la incapacidad completa y el detalle
// la reemplaza. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const disabilitiesPage = { path: "/tenant/app/admin-employees/disabilities", type: "page" } as const;
const BASE = "/tenant/admin-employees/disabilities";
const one = (id: string) => `${BASE}/${pathId(id)}`;
const sheet = (id: string, sheetId: string) => `${one(id)}/sheets/${pathId(sheetId)}`;

/** from/to traen las que tienen algún día en el rango. */
export async function fetchDisabilities(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  status?: DisabilityStatus;
  category?: DisabilityCategory;
  folio?: string;
}) {
  return runAction(() => apiRequest<IDisability[]>("GET", BASE, { query: args }));
}

export async function findDisability(id: string) {
  return runAction(() => apiRequest<IDisability>("GET", one(id)));
}

export async function createDisability(data: DisabilityInput) {
  return runAction(() => apiRequest<IDisability>("POST", BASE, { body: { ...data } }), disabilitiesPage);
}

export async function updateDisability(id: string, data: DisabilityUpdate) {
  return runAction(() => apiRequest<IDisability>("PATCH", one(id), { body: { ...data } }), disabilitiesPage);
}

/** Motivo obligatorio. */
export async function deleteDisability(id: string, reason: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", one(id), { body: { reason } }), disabilitiesPage);
}

export async function addDisabilitySheet(id: string, data: DisabilitySheetInput) {
  return runAction(() => apiRequest<IDisability>("POST", `${one(id)}/sheets`, { body: { ...data } }), disabilitiesPage);
}

export async function updateDisabilitySheet(id: string, sheetId: string, data: Partial<DisabilitySheetInput>) {
  return runAction(() => apiRequest<IDisability>("PATCH", sheet(id, sheetId), { body: { ...data } }), disabilitiesPage);
}

export async function removeDisabilitySheet(id: string, sheetId: string) {
  return runAction(() => apiRequest<IDisability>("DELETE", sheet(id, sheetId)), disabilitiesPage);
}

/** Mismas reglas que el Expediente: bytes con su Content-Type y el nombre en X-File-Name. */
async function putFile(path: string, formData: FormData): Promise<ActionResponse<IDisability>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó el archivo" };
  if (!EMPLOYEE_DOC_TYPES.includes(file.type)) return { success: false, status: 415, message: "El archivo debe ser PDF, JPG, PNG o WebP" };
  if (file.size > MAX_EMPLOYEE_DOC_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 10 MB" };

  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IDisability>("PUT", path, { file: { data, contentType: file.type, name: file.name } }), disabilitiesPage);
}

export async function uploadDisabilitySheetFile(id: string, sheetId: string, formData: FormData) {
  return putFile(`${sheet(id, sheetId)}/file`, formData);
}

export async function removeDisabilitySheetFile(id: string, sheetId: string) {
  return runAction(() => apiRequest<IDisability>("DELETE", `${sheet(id, sheetId)}/file`), disabilitiesPage);
}

const documentPath = (id: string, kind: DisabilityDocumentKind) => `${one(id)}/documents/${kind}/file`;
// El tipo llega del cliente: solo los tres documentos que existen
const invalidKind: ActionResponse<IDisability> = { success: false, status: 400, message: "Documento no válido" };

export async function uploadDisabilityDocument(id: string, kind: DisabilityDocumentKind, formData: FormData) {
  if (!DISABILITY_DOCUMENT_KINDS.includes(kind)) return invalidKind;
  return putFile(documentPath(id, kind), formData);
}

export async function removeDisabilityDocument(id: string, kind: DisabilityDocumentKind) {
  if (!DISABILITY_DOCUMENT_KINDS.includes(kind)) return invalidKind;
  return runAction(() => apiRequest<IDisability>("DELETE", documentPath(id, kind)), disabilitiesPage);
}

export async function deliverDisability(id: string) {
  return runAction(() => apiRequest<IDisability>("POST", `${one(id)}/deliver`), disabilitiesPage);
}

export async function dischargeDisability(id: string, data: DisabilityDischargeInput) {
  return runAction(() => apiRequest<IDisability>("POST", `${one(id)}/discharge`, { body: { ...data } }), disabilitiesPage);
}

export async function undoDisabilityDischarge(id: string) {
  return runAction(() => apiRequest<IDisability>("DELETE", `${one(id)}/discharge`), disabilitiesPage);
}
