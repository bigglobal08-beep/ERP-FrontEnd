import { fetchEmployeeSettings } from "@/app/actions/employee-settings-actions";
import type { IEmployeeSettingsSections } from "./interface";

/**
 * Cuántos testigos pide Configuración → Actas. null si no se pudo leer (sin permiso de ver la configuración): entonces
 * el número exacto lo revisa solo el back.
 */
export async function actWitnesses(): Promise<number | null> {
  const settings = await fetchEmployeeSettings();
  const witnesses = settings.success ? settings.data?.acts?.witnesses : null;
  return typeof witnesses === "number" && witnesses > 0 ? witnesses : null;
}

/**
 * Cuántos días de castigo pide Configuración → Penalizaciones. null si no se pudo leer: entonces el número exacto lo
 * revisa solo el back.
 */
export async function penaltyDays(): Promise<number | null> {
  const settings = await fetchEmployeeSettings();
  const days = settings.success ? settings.data?.penalties?.days : null;
  return typeof days === "number" && days > 0 ? days : null;
}

/** Configuración → Constancias (firmas, testigos y artículos). null si no se pudo leer: lo revisa solo el back. */
export async function certificatesConfig(): Promise<IEmployeeSettingsSections["certificates"] | null> {
  const settings = await fetchEmployeeSettings();
  return settings.success ? (settings.data?.certificates ?? null) : null;
}
