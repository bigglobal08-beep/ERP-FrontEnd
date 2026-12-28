import type { ThemePreference } from "@/lib/theme";

export interface IAdmin {
  id: string;
  email: string;
  name: string;
  permissions: string[];
  active: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Tema elegido (null = nunca lo ha elegido). Opcional mientras el back no lo mande. */
  theme?: ThemePreference | null;
  /** Foto de perfil: URL firmada de 1 hora, no guardarla. Las respuestas de crear y editar no la traen. */
  photoUrl?: string | null;
}

// Solo oculta o deshabilita en pantalla: el backend siempre vuelve a validar
export const can = (admin: Pick<IAdmin, "permissions">, permission: string) => admin.permissions.includes(permission);
