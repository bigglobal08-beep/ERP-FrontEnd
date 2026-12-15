"use server";

import { apiRequest, runAction } from "@/lib/api";

// Preferencias del usuario de la sesión (empresa): columnas ocultas de las tablas de captura.
// Sin revalidar: la tabla ya se actualizó en la página.

/** Columnas que el usuario ocultó en esa tabla; null = nunca eligió (se usan las de fábrica). */
export async function fetchHiddenColumns(table: string) {
  return runAction(() => apiRequest<string[] | null>("GET", "/tenant/auth/me/columns", { query: { table } }));
}

export async function saveHiddenColumns(table: string, hidden: string[]) {
  return runAction(() => apiRequest<string[]>("PUT", "/tenant/auth/me/columns", { body: { table, hidden } }));
}
