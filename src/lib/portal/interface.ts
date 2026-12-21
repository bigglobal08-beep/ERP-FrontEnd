// Portal de la persona (empleado sin usuario, o usuario del ERP ligado a un empleado). Misma forma que el back.
import type { SignatureSlot } from "@/lib/adminEmployees/permits";

/** signature = te toca firmar; result = resultado de tu incidencia. complete = esa firma ya se hizo, se rechazó o se eliminó. */
export interface INotification {
  id: string;
  kind: "signature" | "result";
  ref: { type: "permit" | "vacation" | "overtime" | "absenceAct" | "penalty" | "certificate"; id: string };
  // employee: horas extras que capturó su líder y le toca firmar
  slot: SignatureSlot | null;
  title: string;
  message: string;
  status: "pending" | "read" | "complete";
  createdAt: string;
  readAt: string | null;
  completedAt: string | null;
}

/** Mi firma: url firmada de 1 hora. */
export interface IMySignature {
  configured: boolean;
  url: string | null;
  uploadedAt: string | null;
}

/** Tipo de permiso activo del portal (GET /tenant/me/permit-types). */
export interface IPortalPermitType {
  id: string;
  name: string;
  withPay: boolean;
}

export const MY_PERMITS_PATH = "/app/me/permits";
export const MY_VACATIONS_PATH = "/app/me/vacations";
export const MY_OVERTIME_PATH = "/app/me/overtime";
export const TO_SIGN_PATH = "/app/me/to-sign";
export const MY_SIGNATURE_PATH = "/app/me/signature";
/** Acta de inasistencia vista por uno de sus firmantes (solo lectura, leer y firmar). */
export const myAbsenceActHref = (id: string) => `/app/me/absence-acts/${encodeURIComponent(id)}`;
export const myAbsenceActPdfHref = (id: string) => `${myAbsenceActHref(id)}/pdf`;
/** Penalización vista por uno de sus firmantes (solo lectura, leer y firmar). */
export const myPenaltyHref = (id: string) => `/app/me/penalties/${encodeURIComponent(id)}`;
export const myPenaltyPdfHref = (id: string) => `${myPenaltyHref(id)}/pdf`;
/** Constancia vista por uno de sus firmantes (solo lectura, leer y firmar). */
export const myCertificateHref = (id: string) => `/app/me/certificates/${encodeURIComponent(id)}`;
export const myCertificatePdfHref = (id: string) => `${myCertificateHref(id)}/pdf`;

export const PORTAL_LINKS = [
  { label: "Mis permisos", route: MY_PERMITS_PATH },
  { label: "Mis vacaciones", route: MY_VACATIONS_PATH },
  { label: "Mis horas extras", route: MY_OVERTIME_PATH },
  { label: "Por firmar", route: TO_SIGN_PATH },
  { label: "Mi firma", route: MY_SIGNATURE_PATH },
] as const;

/** Abre un permiso de la página (desde la campana). */
export const openPermitHref = (path: string, id: string) => `${path}?open=${encodeURIComponent(id)}`;

/** Abre unas vacaciones: en Por firmar además elige la pestaña de Vacaciones (ref=vacation). */
export const openVacationHref = (path: string, id: string) => `${path}?ref=vacation&open=${encodeURIComponent(id)}`;

/** Abre unas horas extras: en Por firmar además elige la pestaña de Horas extras (ref=overtime). */
export const openOvertimeHref = (path: string, id: string) => `${path}?ref=overtime&open=${encodeURIComponent(id)}`;

// Firma dibujada: tamaño del PNG y tope del back
export const SIGNATURE_WIDTH = 600;
export const SIGNATURE_HEIGHT = 200;
export const MAX_SIGNATURE_BYTES = 300 * 1024;
// Cada cuánto se pide el contador de la campana
export const NOTIFICATIONS_POLL_MS = 60_000;
