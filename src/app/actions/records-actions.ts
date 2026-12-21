"use server";

import {
  EMPLOYEE_DOC_TYPES,
  MAX_EMPLOYEE_DOC_BYTES,
  type DocTypeInput,
  type EmployeeDocInput,
  type EmployeeDocUpdate,
  type ExpiringDocStatus,
  type IDocType,
  type IEmployeeDoc,
  type IExpiringDoc,
} from "@/lib/adminEmployees/records";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";

// Tipos de documento (sección admin-employees-config; los lee también quien lee el expediente) y expediente de
// cada empleado (admin-employees-records). El back valida módulo y permisos.
// Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const configPage = { path: "/tenant/app/admin-employees/configSystem", type: "page" } as const;
const BASE = "/tenant/admin-employees";
const docsPath = (employeeId: string) => `${BASE}/employees/${pathId(employeeId)}/documents`;

// ---- Tipos de documento ----

/** Sin active trae todos, ordenados por nombre. La primera vez el back carga los de por defecto. */
export async function fetchDocTypes(args: { active?: boolean } = {}) {
  return runAction(() => apiRequest<IDocType[]>("GET", `${BASE}/document-types`, { query: args }));
}

export async function createDocType(data: DocTypeInput) {
  return runAction(() => apiRequest<IDocType>("POST", `${BASE}/document-types`, { body: { ...data } }), configPage);
}

// Archivar = { active: false } (no hay eliminar)
export async function updateDocType(id: string, data: Partial<DocTypeInput>) {
  return runAction(() => apiRequest<IDocType>("PATCH", `${BASE}/document-types/${pathId(id)}`, { body: { ...data } }), configPage);
}

// ---- Documentos por vencer (toda la empresa, permiso de leer el expediente) ----

/** Vencidos y por vencer primero (el más urgente arriba) y los sin fecha al final; dataExtra.summary con el conteo. */
export async function fetchExpiringDocs(args: {
  page?: number;
  limit?: number;
  status?: ExpiringDocStatus;
  departmentId?: string;
  branchId?: string;
  search?: string;
}) {
  return runAction(() => apiRequest<IExpiringDoc[]>("GET", `${BASE}/expiring-documents`, { query: args }));
}

// ---- Expediente ----
// Cada acción responde el documento actualizado y la pestaña reemplaza el renglón: no se revalida la ficha

/** Ordenados por tipo; dataExtra.summary con el conteo por estado. */
export async function fetchEmployeeDocs(employeeId: string) {
  return runAction(() => apiRequest<IEmployeeDoc[]>("GET", docsPath(employeeId)));
}

export async function addEmployeeDoc(employeeId: string, data: EmployeeDocInput) {
  return runAction(() => apiRequest<IEmployeeDoc>("POST", docsPath(employeeId), { body: { ...data } }));
}

export async function updateEmployeeDoc(employeeId: string, documentId: string, data: EmployeeDocUpdate) {
  return runAction(() => apiRequest<IEmployeeDoc>("PATCH", `${docsPath(employeeId)}/${pathId(documentId)}`, { body: { ...data } }));
}

/** Saca el documento del expediente y borra su archivo; responde { id }. */
export async function deleteEmployeeDoc(employeeId: string, documentId: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${docsPath(employeeId)}/${pathId(documentId)}`));
}

/** FormData con "file": va tal cual (bytes) con su Content-Type y el nombre en X-File-Name. */
export async function uploadEmployeeDocFile(employeeId: string, documentId: string, formData: FormData): Promise<ActionResponse<IEmployeeDoc>> {
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó el archivo" };
  if (!EMPLOYEE_DOC_TYPES.includes(file.type)) return { success: false, status: 415, message: "El archivo debe ser PDF, JPG, PNG o WebP" };
  if (file.size > MAX_EMPLOYEE_DOC_BYTES) return { success: false, status: 413, message: "El archivo pesa más de 10 MB" };

  const data = await file.arrayBuffer();
  return runAction(() =>
    apiRequest<IEmployeeDoc>("PUT", `${docsPath(employeeId)}/${pathId(documentId)}/file`, {
      file: { data, contentType: file.type, name: file.name },
    }),
  );
}

/** Borra el archivo; el documento se queda en el expediente, sin archivo. */
export async function removeEmployeeDocFile(employeeId: string, documentId: string) {
  return runAction(() => apiRequest<IEmployeeDoc>("DELETE", `${docsPath(employeeId)}/${pathId(documentId)}/file`));
}
