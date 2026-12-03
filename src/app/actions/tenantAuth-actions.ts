"use server";

import { redirect } from "next/navigation";
import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { getHostContext } from "@/lib/hostContext";
import { clearTenantSessionCookie, setTenantSessionCookie } from "@/lib/session";
import type {
  ITenantLoginResponse,
  ITenantLoginUser,
  ITenantUser,
} from "@/lib/tenantAuth/interface";
import type {
  ChangePasswordSchemaType,
  TemporaryPasswordSchemaType,
} from "@/schemas/password.schema";

export async function tenantLogin(credentials: {
  email: string;
  password: string;
}): Promise<ActionResponse<ITenantLoginUser>> {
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
  // El token no regresa al navegador. Del usuario solo va lo que pide el aviso de contraseña temporal
  const user = res.data.user;
  return {
    success: true,
    status: res.status,
    message: res.message,
    data: user
      ? { id: user.id, name: user.name, mustChangePassword: user.mustChangePassword === true }
      : undefined,
  };
}

export async function tenantLogout() {
  await clearTenantSessionCookie();
  redirect("/auth");
}

// La API respondió 403 a una acción: la empresa se suspendió con la sesión abierta
export async function tenantLogoutSuspended() {
  await clearTenantSessionCookie();
  redirect("/auth?suspended=1");
}

// Primer inicio de sesión: cambia la temporal sin pedirla. Un 401 lo redirige apiRequest
export async function replaceTemporaryPassword(data: TemporaryPasswordSchemaType) {
  const res = await runAction(
    () =>
      apiRequest<{ user: ITenantUser }>("PUT", "/tenant/auth/me/temporary-password", {
        body: { newPassword: data.newPassword, confirmPassword: data.confirmPassword },
      }),
    // Ruta real en disco: el proxy reescribe /app hacia /tenant/app
    { path: "/tenant/app", type: "layout" },
  );
  // Al navegador solo le sirve saber que ya no es temporal
  return { ...res, data: undefined };
}

// Cambio desde el perfil: pide la actual
export async function changeTenantPassword(data: ChangePasswordSchemaType) {
  const res = await runAction(
    () =>
      apiRequest<{ user: ITenantUser }>("PATCH", "/tenant/auth/me/password", {
        body: {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
          confirmPassword: data.confirmPassword,
        },
      }),
    // Ruta real en disco: el proxy reescribe /app hacia /tenant/app
    { path: "/tenant/app", type: "layout" },
  );
  return { ...res, data: undefined };
}
