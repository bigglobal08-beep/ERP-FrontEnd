// Portal de la persona (empleado sin usuario, o usuario del ERP ligado a un empleado). Misma forma que el back.
import type { SignatureSlot } from "@/lib/adminEmployees/permits";

/**
 * signature = te toca firmar; result = resultado de tu incidencia; docExpiring = un documento del expediente que
 * subiste está por vencer o venció (solo en la campana del ERP). complete = esa firma ya se hizo, se rechazó o se
 * eliminó; en docExpiring, el documento ya se renovó o se quitó. visitor = llegó una visita para ti (informativo);
 * complete = la visita ya se fue.
 */
export interface INotification {
  id: string;
  kind: "signature" | "result" | "docExpiring" | "visitor" | "delivery";
  ref: { type: "permit" | "vacation" | "overtime" | "absenceAct" | "penalty" | "certificate" | "employeeDoc" | "visitor" | "logisticsVisit"; id: string };
  // Empleado del que trata (docExpiring: abre su expediente). Opcional: el portal anterior no lo manda
  employeeId?: string | null;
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
export const MY_DIRECTORY_PATH = "/app/me/directory";
/** Acta de inasistencia vista por uno de sus firmantes (solo lectura, leer y firmar). */
export const myAbsenceActHref = (id: string) => `/app/me/absence-acts/${encodeURIComponent(id)}`;
export const myAbsenceActPdfHref = (id: string) => `${myAbsenceActHref(id)}/pdf`;
/** Penalización vista por uno de sus firmantes (solo lectura, leer y firmar). */
export const myPenaltyHref = (id: string) => `/app/me/penalties/${encodeURIComponent(id)}`;
export const myPenaltyPdfHref = (id: string) => `${myPenaltyHref(id)}/pdf`;
/** Constancia vista por uno de sus firmantes (solo lectura, leer y firmar). */
export const myCertificateHref = (id: string) => `/app/me/certificates/${encodeURIComponent(id)}`;
export const myCertificatePdfHref = (id: string) => `${myCertificateHref(id)}/pdf`;
/** PDF de una responsiva de equipo en la que estoy (BORRADOR mientras falta la entrega). */
export const myDeviceWaiverPdfHref = (assignmentId: string) => `/app/me/device-waivers/${encodeURIComponent(assignmentId)}/pdf`;

export const PORTAL_LINKS = [
  { label: "Mis permisos", route: MY_PERMITS_PATH },
  { label: "Mis vacaciones", route: MY_VACATIONS_PATH },
  { label: "Mis horas extras", route: MY_OVERTIME_PATH },
  { label: "Por firmar", route: TO_SIGN_PATH },
  { label: "Mi firma", route: MY_SIGNATURE_PATH },
  { label: "Directorio", route: MY_DIRECTORY_PATH },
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
