import { DEFAULT_TIMEZONE } from "@/lib/adminEmployees/attendance";
import { companyTimeZone } from "@/lib/adminEmployees/companyTimeZone";
import type { ITenantMe } from "@/lib/tenantAuth/interface";

/**
 * Zona para las fechas y horas del portal. Un empleado sin usuario no puede leer la Configuración (el back le
 * respondería 403): usa la de Ciudad de México. Un usuario ligado usa la de la empresa si puede verla. Solo servidor.
 */
export async function portalTimeZone(me: Pick<ITenantMe, "user">): Promise<string> {
  return me.user ? companyTimeZone() : DEFAULT_TIMEZONE;
}
