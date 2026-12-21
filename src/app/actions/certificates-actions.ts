"use server";

import { revalidatePath } from "next/cache";
import type { ActSignInput } from "@/lib/adminEmployees/absenceActs";
import type { CertificateInput, CertificateSanction, CertificateStatus, ICertificate } from "@/lib/adminEmployees/certificates";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Constancias (admin-employees-certificates), vista de RH. Cada cambio responde la constancia completa y el detalle la
// reemplaza. Ruta real en disco: el proxy reescribe /app hacia /tenant/app
const certificatesPage = { path: "/tenant/app/admin-employees/certificates", type: "layout" } as const;
// Crear o cancelar cambia también Faltas (los días de suspensión ya no llevan falta)
const absencesPage = { path: "/tenant/app/admin-employees/absences", type: "page" } as const;
const BASE = "/tenant/admin-employees/certificates";
const one = (id: string) => `${BASE}/${pathId(id)}`;

/** from/to filtran por la fecha de los hechos. */
export async function fetchCertificates(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  employeeId?: string;
  departmentId?: string;
  sanction?: CertificateSanction;
  status?: CertificateStatus;
}) {
  return runAction(() => apiRequest<ICertificate[]>("GET", BASE, { query: args }));
}

export async function findCertificate(id: string) {
  return runAction(() => apiRequest<ICertificate>("GET", one(id)));
}

/** Cuenta desde ya. 400 con campo (o sin campo si falta configurar Aprobadores); 409 si un día ya está en otra. */
export async function createCertificate(data: CertificateInput) {
  const res = await runAction(() => apiRequest<ICertificate>("POST", BASE, { body: { ...data } }), certificatesPage);
  if (res.success) revalidatePath(absencesPage.path, absencesPage.type);
  return res;
}

/** Motivo obligatorio. Los días de suspensión vuelven a ser normales y el PDF sale del expediente. */
export async function cancelCertificate(id: string, reason: string) {
  const res = await runAction(() => apiRequest<{ id: string }>("DELETE", one(id), { body: { reason } }), certificatesPage);
  if (res.success) revalidatePath(absencesPage.path, absencesPage.type);
  return res;
}

/** Firmar en la sesión de RH con el NIP o contraseña de quien firma (y su firma dibujada si no tiene guardada). */
export async function signCertificateSlot(id: string, slotId: string, data: ActSignInput) {
  return runAction(() => apiRequest<ICertificate>("POST", `${one(id)}/signatures/${pathId(slotId)}/sign`, { body: { ...data } }), certificatesPage);
}

export async function refuseCertificate(id: string) {
  return runAction(() => apiRequest<ICertificate>("POST", `${one(id)}/refusal`), certificatesPage);
}

export async function undoCertificateRefusal(id: string) {
  return runAction(() => apiRequest<ICertificate>("DELETE", `${one(id)}/refusal`), certificatesPage);
}
