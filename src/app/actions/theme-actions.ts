"use server";

import { apiRequest, runAction } from "@/lib/api";
import type { ActionResponse } from "@/lib/definitions";
import { getHostContext } from "@/lib/hostContext";
import { isPaletteKey, isThemePreference, type PaletteKey, type ThemePreference } from "@/lib/theme";

/**
 * Guarda el tema en la cuenta de la sesión: admin, usuario de empresa o empleado. La ruta sale del host (nunca del
 * navegador) y apiRequest usa la cookie de ese contexto. Sin revalidar: el tema ya se aplicó en la página.
 */
export async function saveThemePreference(theme: ThemePreference): Promise<ActionResponse<{ theme: ThemePreference }>> {
  if (!isThemePreference(theme)) return { success: false, status: 400, message: "El tema no es válido." };
  const context = await getHostContext();
  if (context.type === "blocked") return { success: false, status: 404, message: "Esta página no está disponible." };
  const path = context.type === "tenant" ? "/tenant/auth/me/theme" : "/admin/auth/me/theme";
  return runAction(() => apiRequest<{ theme: ThemePreference }>("PATCH", path, { body: { theme } }));
}

/** Guarda la plantilla de Apariencia en la cuenta del usuario de empresa. Sin revalidar: ya se aplicó en la página. */
export async function savePalettePreference(palette: PaletteKey): Promise<ActionResponse<{ palette: PaletteKey }>> {
  if (!isPaletteKey(palette)) return { success: false, status: 400, message: "La plantilla no es válida." };
  return runAction(() => apiRequest<{ palette: PaletteKey }>("PATCH", "/tenant/auth/me/palette", { body: { palette } }));
}
