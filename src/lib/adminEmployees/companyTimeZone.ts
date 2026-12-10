import { fetchEmployeeSettings } from "@/app/actions/employee-settings-actions";
import { DEFAULT_TIMEZONE } from "./attendance";

/**
 * Zona horaria de la empresa (Configuración > General). La lectura pide permiso de ver la Configuración: sin él, o si
 * falla, se usa la del back por defecto (Ciudad de México). Solo servidor.
 */
export async function companyTimeZone(): Promise<string> {
  const res = await fetchEmployeeSettings();
  return (res.success && res.data?.general?.timezone) || DEFAULT_TIMEZONE;
}
