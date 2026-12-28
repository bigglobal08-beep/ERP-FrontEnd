"use server";

import { redirect } from "next/navigation";
import { apiRequest, runAction } from "@/lib/api";
import type { IAdmin } from "@/lib/auth/interface";
import type { ActionResponse } from "@/lib/definitions";
import { readPhoto, type IProfilePhoto } from "@/lib/profilePhoto";
import { clearSessionCookie, setSessionCookie } from "@/lib/session";

export async function login(credentials: {
  email: string;
  password: string;
}): Promise<ActionResponse> {
  const res = await runAction(() =>
    apiRequest<{ token: string; admin: IAdmin }>("POST", "/admin/auth/login", {
      body: { email: credentials.email, password: credentials.password },
      auth: false,
    }),
  );
  if (!res.success || !res.data?.token) {
    return { ...res, success: false, data: undefined };
  }

  await setSessionCookie(res.data.token);
  // El token no regresa al navegador
  return { success: true, status: res.status, message: res.message };
}

export async function logout() {
  await clearSessionCookie();
  redirect("/auth");
}

export async function changeOwnPassword(data: {
  currentPassword: string;
  newPassword: string;
}) {
  const res = await runAction(() =>
    apiRequest<{ token: string }>("PATCH", "/admin/auth/me/password", {
      body: {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      },
    }),
  );
  // Las demás sesiones se cierran; ésta sigue con el token nuevo, que no llega al navegador
  if (res.success && res.data?.token) await setSessionCookie(res.data.token);
  return { ...res, data: undefined };
}

/** Foto de Mi perfil del administrador. FormData con "photo"; va tal cual (bytes). */
export async function saveOwnPhoto(formData: FormData): Promise<ActionResponse<IProfilePhoto>> {
  const photo = await readPhoto(formData);
  if ("error" in photo) return photo.error;
  return runAction(() => apiRequest<IProfilePhoto>("PUT", "/admin/auth/me/photo", { file: photo.file }));
}

export async function removeOwnPhoto(): Promise<ActionResponse<IProfilePhoto>> {
  return runAction(() => apiRequest<IProfilePhoto>("DELETE", "/admin/auth/me/photo"));
}
