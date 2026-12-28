"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { getHostContext } from "@/lib/hostContext";
import { readPhoto, type IProfilePhoto } from "@/lib/profilePhoto";
import { clearTenantSessionCookie, setTenantSessionCookie } from "@/lib/session";
import type {
  IEmployeeSelf,
  ITenantLoginResponse,
  ITenantLoginResult,
  ITenantUser,
} from "@/lib/tenantAuth/interface";
import type {
  ChangePasswordSchemaType,
  TemporaryPasswordSchemaType,
} from "@/schemas/password.schema";

// identifier: correo (usuario del ERP) o número de empleado (empleado sin usuario)
export async function tenantLogin(credentials: {
  identifier: string;
  password: string;
}): Promise<ActionResponse<ITenantLoginResult>> {
  // La empresa sale del host de la petición, nunca de lo que mande el navegador
  const context = await getHostContext();
  if (context.type !== "tenant") {
    return { success: false, status: 404, message: "Esta página no está disponible." };
  }

  const res = await runAction(() =>
    apiRequest<ITenantLoginResponse>("POST", "/tenant/auth/login", {
      body: {
        identifier: credentials.identifier,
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

  // La cookie se guarda igual para usuario y empleado
  await setTenantSessionCookie(res.data.token);
  // El token no regresa al navegador. Del usuario solo va lo que pide el aviso de contraseña temporal
  const profile = res.data.profile === "employee" ? "employee" : "user";
  const user = profile === "user" ? res.data.user : null;
  return {
    success: true,
    status: res.status,
    message: res.message,
    data: {
      profile,
      suggestPassword: profile === "employee" && res.data.suggestPassword === true,
      user: user
        ? {
            id: user.id,
            name: user.name,
            mustChangePassword: user.mustChangePassword === true,
            mustChangePasswordNow: user.mustChangePasswordNow === true,
            passwordPostponesLeft: user.passwordPostponesLeft ?? 0,
            temporaryPasswordExpiresAt: user.temporaryPasswordExpiresAt ?? null,
          }
        : null,
    },
  };
}

// Solo borra la cookie. La navegación a /auth la hace el cliente con una carga completa:
// un redirect desde una server action no pasa por proxy.ts y mostraría el login del admin
export async function tenantLogout() {
  await clearTenantSessionCookie();
}

// La API respondió 403 a una acción: la empresa se suspendió con la sesión abierta.
// Igual que tenantLogout: el cliente navega a /auth?suspended=1 con una carga completa
export async function tenantLogoutSuspended() {
  await clearTenantSessionCookie();
}

// Primer inicio de sesión: cambia la temporal sin pedirla. Un 401 lo redirige apiRequest. Cambiar la contraseña
// cierra las demás sesiones: el back manda un token nuevo para esta y se guarda en la cookie
export async function replaceTemporaryPassword(data: TemporaryPasswordSchemaType) {
  const res = await runAction(
    () =>
      apiRequest<{ user: ITenantUser; token?: string }>("PUT", "/tenant/auth/me/temporary-password", {
        body: { newPassword: data.newPassword, confirmPassword: data.confirmPassword },
      }),
    // Ruta real en disco: el proxy reescribe /app hacia /tenant/app
    { path: "/tenant/app", type: "layout" },
  );
  if (res.success && res.data?.token) await setTenantSessionCookie(res.data.token);
  // Al navegador solo le sirve saber que ya no es temporal
  return { ...res, data: undefined };
}

// Cambio desde el perfil: pide la actual. Cierra las demás sesiones; esta sigue con el token nuevo
export async function changeTenantPassword(data: ChangePasswordSchemaType) {
  const res = await runAction(
    () =>
      apiRequest<{ user: ITenantUser; token?: string }>("PATCH", "/tenant/auth/me/password", {
        body: {
          currentPassword: data.currentPassword,
          newPassword: data.newPassword,
          confirmPassword: data.confirmPassword,
        },
      }),
    // Ruta real en disco: el proxy reescribe /app hacia /tenant/app
    { path: "/tenant/app", type: "layout" },
  );
  if (res.success && res.data?.token) await setTenantSessionCookie(res.data.token);
  return { ...res, data: undefined };
}

// Olvidé mi contraseña: el back manda el enlace al correo (si existe) por el SMTP de la empresa. La empresa sale del
// host, nunca del navegador. Responde lo mismo exista o no el correo
export async function requestPasswordReset(email: string): Promise<ActionResponse<undefined>> {
  const context = await getHostContext();
  if (context.type !== "tenant") return { success: false, status: 404, message: "Esta página no está disponible." };
  const res = await runAction(() =>
    apiRequest<null>("POST", "/tenant/auth/forgot-password", { body: { tenant: context.slug, email }, auth: false }),
  );
  return { ...res, data: undefined };
}

// Elegir la contraseña nueva con el enlace del correo (cierra todas las sesiones del usuario)
export async function resetPasswordWithToken(data: { token: string; newPassword: string; confirmPassword: string }): Promise<ActionResponse<undefined>> {
  const context = await getHostContext();
  if (context.type !== "tenant") return { success: false, status: 404, message: "Esta página no está disponible." };
  const res = await runAction(() =>
    apiRequest<null>("POST", "/tenant/auth/reset-password", { body: { tenant: context.slug, ...data }, auth: false }),
  );
  return { ...res, data: undefined };
}

// Empleado sin usuario: crea su contraseña (sin pedir nada más) o la cambia (con la actual)
export async function saveEmployeePassword(data: {
  currentPassword?: string;
  newPassword: string;
  confirmPassword: string;
}) {
  const res = await runAction(
    () =>
      apiRequest<{ employee: IEmployeeSelf }>("PUT", "/tenant/auth/me/employee-password", {
        body: {
          ...(data.currentPassword ? { currentPassword: data.currentPassword } : {}),
          newPassword: data.newPassword,
          confirmPassword: data.confirmPassword,
        },
      }),
    // Ruta real en disco: el proxy reescribe /app hacia /tenant/app
    { path: "/tenant/app", type: "layout" },
  );
  return { ...res, data: undefined };
}

// Cambio desde Mi perfil del empleado: misma forma que el de los usuarios (pide la actual)
export async function changeEmployeePassword(data: ChangePasswordSchemaType) {
  return saveEmployeePassword(data);
}

/** Foto de Mi perfil: usuario o empleado, según la sesión. FormData con "photo"; va tal cual (bytes). */
export async function saveTenantPhoto(formData: FormData): Promise<ActionResponse<IProfilePhoto>> {
  const photo = await readPhoto(formData);
  if ("error" in photo) return photo.error;
  return runAction(() => apiRequest<IProfilePhoto>("PUT", "/tenant/auth/me/photo", { file: photo.file }));
}

export async function removeTenantPhoto(): Promise<ActionResponse<IProfilePhoto>> {
  return runAction(() => apiRequest<IProfilePhoto>("DELETE", "/tenant/auth/me/photo"));
}
