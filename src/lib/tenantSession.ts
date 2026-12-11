import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ApiError, apiRequest } from "./api";
import { getHostContext } from "./hostContext";
import type { IEmployeeSelf, ITenantMe, ITenantUserMe } from "./tenantAuth/interface";

// Mensaje del back cuando la empresa ya no tiene Administración de empleados (sesión de empleado)
const EMPLOYEES_DISABLED = "Tu empresa no tiene activo el acceso de empleados";

// Lee /me una vez por render y sin "use cache": el back revisa empresa y usuario (o empleado) en cada petición
export const getCurrentTenant = cache(async (): Promise<ITenantMe> => {
  const context = await getHostContext();
  if (context.type !== "tenant") notFound();

  let me: ITenantMe;
  try {
    ({ data: me } = await apiRequest<ITenantMe>("GET", "/tenant/auth/me"));
  } catch (error) {
    // 403: empresa suspendida, o sin acceso de empleados (no se dice "suspendida" cuando no lo está).
    // Un Server Component no borra cookies: lo hace la ruta
    if (error instanceof ApiError && error.status === 403) {
      redirect(
        error.message.startsWith(EMPLOYEES_DISABLED)
          ? "/auth/expired?reason=employees"
          : "/auth/expired?reason=suspended",
      );
    }
    throw error;
  }

  // Una sesión solo vale en su empresa, aunque el host se haya cambiado a mano
  if (me.company.tenant !== context.slug) redirect("/auth/expired");
  return me;
});

/**
 * Sesión de las pantallas del portal (/app/me/*): el empleado, o el usuario ligado a un empleado. Un usuario sin
 * empleado ligado (ej. el dueño) no tiene portal: el back le responde 403 y aquí regresa a su inicio.
 */
export async function getCurrentPerson(): Promise<ITenantMe & { employee: IEmployeeSelf }> {
  const me = await getCurrentTenant();
  if (!me.employee) redirect("/app");
  return me as ITenantMe & { employee: IEmployeeSelf };
}

/**
 * Sesión de las pantallas de los módulos del ERP: solo usuarios. Un empleado sin usuario que entra a mano a
 * /app/<módulo> regresa a su inicio (el back responde 403 "solo para usuarios del sistema" a esas rutas, y un 403
 * se tomaría como empresa suspendida).
 */
export async function getCurrentTenantUser(): Promise<ITenantUserMe> {
  const me = await getCurrentTenant();
  if (me.profile === "employee" || !me.user) redirect("/app");
  return me as ITenantUserMe;
}
