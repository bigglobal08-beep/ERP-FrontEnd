"use server";

import type {
  AssignDeviceInput,
  CreateDeviceInput,
  IDevice,
  IDeviceAssignment,
  IDeviceCredentials,
  IDeviceDetail,
  IDeviceFilters,
  IDirectoryEntry,
  IDirectoryFilters,
  ReturnDeviceInput,
  SignWaiverInput,
  UpdateAssignmentInput,
  UpdateDeviceInput,
  WaiverSlot,
} from "@/lib/adminEmployees/devices";
import { apiRequest, pathId, runAction } from "@/lib/api";

// Dispositivos (admin-employees-devices) y Directorio. El back valida módulo y permisos; las contraseñas piden además
// admin-employees-device-credentials. El proxy reescribe /app hacia /tenant/app
const devicesPage = { path: "/tenant/app/admin-employees/devices", type: "page" } as const;
const ROOT = "/tenant/admin-employees/devices";

type ListArgs = { page?: number; limit?: number };

/** Lista con la asignación actual de cada uno. */
export async function fetchDevices(args: ListArgs & IDeviceFilters) {
  return runAction(() => apiRequest<IDevice[]>("GET", ROOT, { query: { ...args } }));
}

/** Detalle con el historial de asignaciones (sin contraseñas). */
export async function findDeviceById(id: string) {
  return runAction(() => apiRequest<IDeviceDetail>("GET", `${ROOT}/${pathId(id)}`));
}

export async function createDevice(data: CreateDeviceInput) {
  return runAction(() => apiRequest<IDevice>("POST", ROOT, { body: { ...data } }), devicesPage);
}

/** Solo lo que cambia; "" o null borra. */
export async function updateDevice(id: string, data: UpdateDeviceInput) {
  return runAction(() => apiRequest<IDevice>("PATCH", `${ROOT}/${pathId(id)}`, { body: { ...data } }), devicesPage);
}

/** Contraseñas descifradas. Es POST para que cada consulta quede en la bitácora; no se guardan en ningún lado. */
export async function revealDeviceCredentials(id: string) {
  return runAction(() => apiRequest<IDeviceCredentials>("POST", `${ROOT}/${pathId(id)}/credentials`, { body: {} }));
}

/** Asignar o reasignar (cierra la anterior ese mismo día). */
export async function assignDevice(id: string, data: AssignDeviceInput) {
  return runAction(
    () => apiRequest<IDeviceAssignment>("POST", `${ROOT}/${pathId(id)}/assign`, { body: { ...data } }),
    devicesPage,
  );
}

/** Editar la asignación actual: solo lo que cambia. */
export async function updateDeviceAssignment(id: string, data: UpdateAssignmentInput) {
  return runAction(
    () => apiRequest<IDeviceAssignment>("PATCH", `${ROOT}/${pathId(id)}/assignment`, { body: { ...data } }),
    devicesPage,
  );
}

/** Recoger: cierra la asignación actual; status = cómo queda el equipo. */
export async function returnDevice(id: string, data: ReturnDeviceInput) {
  return runAction(() => apiRequest<IDevice>("POST", `${ROOT}/${pathId(id)}/return`, { body: { ...data } }), devicesPage);
}

/** Firma en persona de una casilla de la responsiva. Regresa el detalle completo del dispositivo. */
export async function signDeviceWaiver(id: string, assignmentId: string, slot: WaiverSlot, data: SignWaiverInput) {
  return runAction(
    () =>
      apiRequest<IDeviceDetail>(
        "POST",
        `${ROOT}/${pathId(id)}/assignments/${pathId(assignmentId)}/waiver/${pathId(slot)}/sign`,
        { body: { ...data } },
      ),
    devicesPage,
  );
}

/** Directorio para RH (permiso admin-employees-directory). */
export async function fetchDirectory(args: ListArgs & IDirectoryFilters) {
  return runAction(() => apiRequest<IDirectoryEntry[]>("GET", "/tenant/admin-employees/directory", { query: { ...args } }));
}

/** Directorio del portal: cualquier empleado (NIP o usuario ligado). */
export async function fetchMyDirectory(args: ListArgs & IDirectoryFilters) {
  return runAction(() => apiRequest<IDirectoryEntry[]>("GET", "/tenant/me/directory", { query: { ...args } }));
}
