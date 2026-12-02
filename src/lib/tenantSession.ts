import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ApiError, apiRequest } from "./api";
import { getHostContext } from "./hostContext";
import type { ITenantMe } from "./tenantAuth/interface";

// Lee /me una vez por render y sin "use cache": el back revisa empresa y usuario en cada petición
export const getCurrentTenant = cache(async (): Promise<ITenantMe> => {
  const context = await getHostContext();
  if (context.type !== "tenant") notFound();

  let me: ITenantMe;
  try {
    ({ data: me } = await apiRequest<ITenantMe>("GET", "/tenant/auth/me"));
  } catch (error) {
    // Empresa suspendida con la sesión abierta. Un Server Component no borra cookies: lo hace la ruta
    if (error instanceof ApiError && error.status === 403) {
      redirect("/auth/expired?reason=suspended");
    }
    throw error;
  }

  // Una sesión solo vale en su empresa, aunque el host se haya cambiado a mano
  if (me.company.tenant !== context.slug) redirect("/auth/expired");
  return me;
});
