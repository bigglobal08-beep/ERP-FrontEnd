"use server";

import { redirect } from "next/navigation";
import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { getHostContext } from "@/lib/hostContext";
import { clearTenantSessionCookie, setTenantSessionCookie } from "@/lib/session";
import type { ITenantLoginResponse } from "@/lib/tenantAuth/interface";

export async function tenantLogin(credentials: {
  email: string;
  password: string;
}): Promise<ActionResponse> {
  // La empresa sale del host de la petición, nunca de lo que mande el navegador
  const context = await getHostContext();
  if (context.type !== "tenant") {
    return { success: false, status: 404, message: "Esta página no está disponible." };
  }

  const res = await runAction(() =>
    apiRequest<ITenantLoginResponse>("POST", "/tenant/auth/login", {
      body: {
        email: credentials.email,
        password: credentials.password,
        tenant: context.slug,
      },
      auth: false,
    }),
  );
  if (!res.success) return { ...res, data: undefined };

  // Sin token sería la lista para elegir empresa, que no aplica cuando se manda tenant
  if (!res.data?.token || res.data.company?.tenant !== context.slug) {
    return {
      success: false,
      status: 500,
      message: "No se pudo iniciar sesión. Intenta de nuevo.",
    };
  }

  await setTenantSessionCookie(res.data.token);
  // El token no regresa al navegador
  return { success: true, status: res.status, message: res.message };
}

export async function tenantLogout() {
  await clearTenantSessionCookie();
  redirect("/auth");
}
