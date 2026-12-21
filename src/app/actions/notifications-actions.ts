"use server";

import { apiRequest, pathId, runAction } from "@/lib/api";
import type { INotification } from "@/lib/portal/interface";

// Campana del usuario del ERP (/tenant/notifications): sus avisos (ej. documentos por vencer que subió) y, si está
// ligado a un empleado activo, también los de su empleado. El portal del empleado con NIP sigue en portal-actions.
const BASE = "/tenant/notifications";

export async function fetchUserNotificationCount() {
  return runAction(() => apiRequest<{ pending: number }>("GET", `${BASE}/count`));
}

/** Más recientes primero; dataExtra.pending = sin leer. */
export async function fetchUserNotifications(limit = 20) {
  return runAction(() => apiRequest<INotification[]>("GET", BASE, { query: { limit } }));
}

export async function markUserNotificationRead(id: string) {
  return runAction(() => apiRequest<INotification>("POST", `${BASE}/${pathId(id)}/read`));
}

export async function markAllUserNotificationsRead() {
  return runAction(() => apiRequest<{ updated: number }>("POST", `${BASE}/read-all`));
}
