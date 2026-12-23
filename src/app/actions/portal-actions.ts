"use server";

import type { IAbsenceActForPerson } from "@/lib/adminEmployees/absenceActs";
import type { ICertificateForPerson } from "@/lib/adminEmployees/certificates";
import type { IMyWaiver, WaiverSlot } from "@/lib/adminEmployees/devices";
import type { IMyStatistics } from "@/lib/adminEmployees/statistics";
import type { IPenaltyForPerson } from "@/lib/adminEmployees/penalties";
import type { IPermit, IncidenceStatus, PermitMode, PermitRequestInput } from "@/lib/adminEmployees/permits";
import type { IIncidencePerson } from "@/lib/adminEmployees/permits";
import type { IOvertime, IOvertimeValidationPreview, OvertimeRequestInput } from "@/lib/adminEmployees/overtime";
import type { IVacation, IVacationBalance, IVacationPreview, VacationRequestInput } from "@/lib/adminEmployees/vacations";
import { apiRequest, pathId, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { MAX_SIGNATURE_BYTES, type IMySignature, type INotification, type IPortalPermitType } from "@/lib/portal/interface";

// Portal de la persona (/tenant/me/*): empleado o usuario ligado a un empleado. Sin empleado ligado el back responde 403.
// Las pantallas reemplazan lo que responde cada acción, por eso no se revalida.
const BASE = "/tenant/me";

// ---- Mi firma ----

export async function fetchMySignature() {
  return runAction(() => apiRequest<IMySignature>("GET", `${BASE}/signature`));
}

// FormData con "signature": el PNG dibujado. Va tal cual (bytes), igual que los logos de Formatos
export async function saveMySignature(formData: FormData): Promise<ActionResponse<IMySignature>> {
  const file = formData.get("signature");
  if (!(file instanceof File) || !file.size) return { success: false, status: 400, message: "No llegó la firma" };
  if (file.type !== "image/png") return { success: false, status: 415, message: "La firma debe ser PNG" };
  if (file.size > MAX_SIGNATURE_BYTES) return { success: false, status: 413, message: "La firma pesa más de 300 KB" };
  const data = await file.arrayBuffer();
  return runAction(() => apiRequest<IMySignature>("PUT", `${BASE}/signature`, { file: { data, contentType: "image/png" } }));
}

export async function removeMySignature() {
  return runAction(() => apiRequest<IMySignature>("DELETE", `${BASE}/signature`));
}

// ---- Campana ----

export async function fetchNotificationCount() {
  return runAction(() => apiRequest<{ pending: number }>("GET", `${BASE}/notifications/count`));
}

/** dataExtra.pending trae el contador actualizado. */
export async function fetchNotifications(limit = 20) {
  return runAction(() => apiRequest<INotification[]>("GET", `${BASE}/notifications`, { query: { limit } }));
}

export async function markNotificationRead(id: string) {
  return runAction(() => apiRequest<INotification>("POST", `${BASE}/notifications/${pathId(id)}/read`));
}

export async function markAllNotificationsRead() {
  return runAction(() => apiRequest<{ updated: number }>("POST", `${BASE}/notifications/read-all`));
}

// ---- Permisos ----

export async function fetchPortalPermitTypes() {
  return runAction(() => apiRequest<IPortalPermitType[]>("GET", `${BASE}/permit-types`));
}

export async function fetchMyPermits(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  typeId?: string;
  mode?: PermitMode;
  status?: IncidenceStatus;
}) {
  return runAction(() => apiRequest<IPermit[]>("GET", `${BASE}/permits`, { query: args }));
}

/** Permisos de otros que la persona puede firmar ahora (sin paginación). */
export async function fetchPermitsToSign() {
  return runAction(() => apiRequest<IPermit[]>("GET", `${BASE}/permits/to-sign`));
}

/** Un permiso propio o que firma (404 si ya no lo puede ver). */
export async function findMyPermit(id: string) {
  return runAction(() => apiRequest<IPermit>("GET", `${BASE}/permits/${pathId(id)}`));
}

export async function requestPermit(data: PermitRequestInput) {
  return runAction(() => apiRequest<IPermit>("POST", `${BASE}/permits`, { body: { ...data } }));
}

/** Líder = autorizar; RH = validar. */
export async function signPermit(id: string, secret: string) {
  return runAction(() => apiRequest<IPermit>("POST", `${BASE}/permits/${pathId(id)}/sign`, { body: { secret } }));
}

export async function rejectPermit(id: string, data: { secret: string; reason: string }) {
  return runAction(() => apiRequest<IPermit>("POST", `${BASE}/permits/${pathId(id)}/reject`, { body: { ...data } }));
}

// ---- Vacaciones ----

export async function fetchMyVacationBalance() {
  return runAction(() => apiRequest<IVacationBalance>("GET", `${BASE}/vacations/balance`));
}

/** Días que cuentan, regreso, adelantadas y si se puede (problem); el front no los calcula. */
export async function previewMyVacation(startDate: string, endDate: string) {
  return runAction(() => apiRequest<IVacationPreview>("GET", `${BASE}/vacations/preview`, { query: { startDate, endDate } }));
}

export async function fetchMyVacations(args: { page?: number; limit?: number; from?: string; to?: string; status?: IncidenceStatus }) {
  return runAction(() => apiRequest<IVacation[]>("GET", `${BASE}/vacations`, { query: args }));
}

/** Vacaciones de otros que la persona puede firmar ahora (sin paginación). */
export async function fetchVacationsToSign() {
  return runAction(() => apiRequest<IVacation[]>("GET", `${BASE}/vacations/to-sign`));
}

/** Unas vacaciones propias o que firma (404 si ya no las puede ver). */
export async function findMyVacation(id: string) {
  return runAction(() => apiRequest<IVacation>("GET", `${BASE}/vacations/${pathId(id)}`));
}

export async function requestVacation(data: VacationRequestInput) {
  return runAction(() => apiRequest<IVacation>("POST", `${BASE}/vacations`, { body: { ...data } }));
}

/** Líder = autorizar; RH = validar. */
export async function signVacation(id: string, secret: string) {
  return runAction(() => apiRequest<IVacation>("POST", `${BASE}/vacations/${pathId(id)}/sign`, { body: { secret } }));
}

export async function rejectVacation(id: string, data: { secret: string; reason: string }) {
  return runAction(() => apiRequest<IVacation>("POST", `${BASE}/vacations/${pathId(id)}/reject`, { body: { ...data } }));
}

/** El empleado firma, al regresar, que sí las disfrutó. */
export async function confirmVacationEnjoyment(id: string, secret: string) {
  return runAction(() => apiRequest<IVacation>("POST", `${BASE}/vacations/${pathId(id)}/confirm-enjoyment`, { body: { secret } }));
}

/** El motivo es opcional desde el portal. */
export async function deleteMyVacation(id: string, reason?: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/vacations/${pathId(id)}`, { body: reason ? { reason } : {} }));
}

// ---- Horas extras ----

export async function fetchMyOvertime(args: {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  status?: IncidenceStatus;
  payPeriodId?: string;
}) {
  return runAction(() => apiRequest<IOvertime[]>("GET", `${BASE}/overtime`, { query: args }));
}

/** Empleados a los que la persona les puede capturar horas extras como su líder (vacío = no es líder). */
export async function fetchOvertimeTeam() {
  return runAction(() => apiRequest<IIncidencePerson[]>("GET", `${BASE}/overtime/team`));
}

/** Las que le toca firmar ahora: las suyas que capturó su líder, o como líder, Dirección o RH (sin paginación). */
export async function fetchOvertimeToSign() {
  return runAction(() => apiRequest<IOvertime[]>("GET", `${BASE}/overtime/to-sign`));
}

// ---- Actas de inasistencia (cada firmante firma la suya) ----

/** Actas que me toca firmar ahora, con canSign. */
export async function fetchAbsenceActsToSign() {
  return runAction(() => apiRequest<IAbsenceActForPerson[]>("GET", `${BASE}/absence-acts/to-sign`));
}

/** 404 si no estoy en esa acta. */
export async function findMyAbsenceAct(id: string) {
  return runAction(() => apiRequest<IAbsenceActForPerson>("GET", `${BASE}/absence-acts/${pathId(id)}`));
}

// ---- Penalizaciones (cada firmante firma la suya, sin orden) ----

export async function fetchPenaltiesToSign() {
  return runAction(() => apiRequest<IPenaltyForPerson[]>("GET", `${BASE}/penalties/to-sign`));
}

/** 404 si no estoy en esa penalización. */
export async function findMyPenalty(id: string) {
  return runAction(() => apiRequest<IPenaltyForPerson>("GET", `${BASE}/penalties/${pathId(id)}`));
}

/** Firma con mi firma guardada (409 si no tengo) y mi NIP o contraseña (400 en secret si es incorrecto). */
export async function signMyPenalty(id: string, data: { secret: string }) {
  return runAction(() => apiRequest<IPenaltyForPerson>("POST", `${BASE}/penalties/${pathId(id)}/sign`, { body: { secret: data.secret } }));
}

// ---- Constancias (cada firmante firma la suya, sin orden) ----

/** Responsivas de equipo que me toca firmar ahora (como quien recibe o como quien firma por la empresa). */
export async function fetchDeviceWaiversToSign() {
  return runAction(() => apiRequest<IMyWaiver[]>("GET", `${BASE}/device-waivers/to-sign`));
}

/** Firmo una casilla con mi firma guardada y mi NIP o contraseña. */
export async function signMyDeviceWaiver(assignmentId: string, slot: WaiverSlot, data: { secret: string }) {
  return runAction(() =>
    apiRequest<IMyWaiver>("POST", `${BASE}/device-waivers/${pathId(assignmentId)}/${pathId(slot)}/sign`, {
      body: { secret: data.secret },
    }),
  );
}

export async function fetchCertificatesToSign() {
  return runAction(() => apiRequest<ICertificateForPerson[]>("GET", `${BASE}/certificates/to-sign`));
}

/** 404 si no estoy en esa constancia. */
export async function findMyCertificate(id: string) {
  return runAction(() => apiRequest<ICertificateForPerson>("GET", `${BASE}/certificates/${pathId(id)}`));
}

/** Firma con mi firma guardada (409 si no tengo) y mi NIP o contraseña (400 en secret si es incorrecto). */
export async function signMyCertificate(id: string, data: { secret: string }) {
  return runAction(() => apiRequest<ICertificateForPerson>("POST", `${BASE}/certificates/${pathId(id)}/sign`, { body: { secret: data.secret } }));
}

/** Firma con mi firma guardada (409 si no tengo) y mi NIP o contraseña (400 en secret si es incorrecto). */
export async function signMyAbsenceAct(id: string, data: { secret: string }) {
  return runAction(() => apiRequest<IAbsenceActForPerson>("POST", `${BASE}/absence-acts/${pathId(id)}/sign`, { body: { secret: data.secret } }));
}

/** Unas horas extras propias o que firma (404 si ya no las puede ver). */
export async function findMyOvertime(id: string) {
  return runAction(() => apiRequest<IOvertime>("GET", `${BASE}/overtime/${pathId(id)}`));
}

/** Como RH: lo que registró el checador fuera del horario, el reparto sugerido y si se puede validar (problem). */
export async function previewOvertimeValidation(id: string) {
  return runAction(() => apiRequest<IOvertimeValidationPreview>("GET", `${BASE}/overtime/${pathId(id)}/validation-preview`));
}

/** employeeId null = son mías; con employeeId las captura el líder por alguien de su equipo. */
export async function requestOvertime(data: OvertimeRequestInput) {
  return runAction(() => apiRequest<IOvertime>("POST", `${BASE}/overtime`, { body: { ...data } }));
}

/** Firma la casilla que le toca. RH manda además dobles y triples. */
export async function signOvertime(id: string, data: { secret: string; doubleHours?: number; tripleHours?: number }) {
  return runAction(() => apiRequest<IOvertime>("POST", `${BASE}/overtime/${pathId(id)}/sign`, { body: { ...data } }));
}

export async function rejectOvertime(id: string, data: { secret: string; reason: string }) {
  return runAction(() => apiRequest<IOvertime>("POST", `${BASE}/overtime/${pathId(id)}/reject`, { body: { ...data } }));
}

/** El motivo es opcional desde el portal (en "No las reconozco" se pide). */
export async function deleteMyOvertime(id: string, reason?: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/overtime/${pathId(id)}`, { body: reason ? { reason } : {} }));
}

/** El motivo es opcional desde el portal. */
export async function deleteMyPermit(id: string, reason?: string) {
  return runAction(() => apiRequest<{ id: string }>("DELETE", `${BASE}/permits/${pathId(id)}`, { body: reason ? { reason } : {} }));
}

/** Mis totales del año y del periodo de nómina de hoy: siempre los de la persona de la sesión. */
export async function fetchMyStatistics() {
  return runAction(() => apiRequest<IMyStatistics>("GET", `${BASE}/statistics`));
}
