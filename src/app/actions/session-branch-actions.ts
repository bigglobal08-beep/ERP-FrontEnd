"use server";

import { cookies } from "next/headers";
import { CURRENT_BRANCH_COOKIE } from "@/lib/sessionCookie";

// Cambia la sucursal actual (selector de la barra superior). El back la valida en cada petición contra las
// sucursales del usuario; si no le corresponde, usa su sucursal por defecto.
export async function setCurrentBranch(branchId: string) {
  if (!/^[a-f\d]{24}$/i.test(branchId)) return { success: false, message: "Sucursal no válida" };
  (await cookies()).set(CURRENT_BRANCH_COOKIE, branchId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return { success: true, message: "Sucursal cambiada" };
}
