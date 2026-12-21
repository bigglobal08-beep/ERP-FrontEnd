// Correos salientes de RH (Configuración → Correos). Misma forma que IEmployeeEmailSettings del back.

/** Campo de permiso de admin-employees-config: oculto = sin pestaña (el GET responde 403). */
export const EMAILS_FIELD = "emails";

/** Correos que manda RH. Por ahora solo el aviso de documento por vencer. */
export type RhEmailTemplate = "docExpiring";

export interface IRhEmailTemplate {
  enabled: boolean;
  subject: string;
  body: string;
}

export interface IRhEmailVariable {
  key: string;
  label: string;
  example: string;
}

export interface IRhEmailSettings {
  enabled: boolean;
  // true = servidor propio de RH; false = el de la empresa (Ajustes › Correo)
  ownSmtp: boolean;
  // La contraseña nunca llega: hasPassword dice si hay una guardada
  smtp: {
    host: string;
    port: number;
    secure: boolean;
    user: string | null;
    hasPassword: boolean;
    fromName: string;
    fromEmail: string;
    replyTo: string | null;
  };
  // Copias fijas de todo lo que manda RH (máximo 10)
  cc: string[];
  templates: Record<RhEmailTemplate, IRhEmailTemplate>;
  // Texto de fábrica (botón "Restaurar texto de fábrica")
  defaultTemplates: Record<RhEmailTemplate, IRhEmailTemplate>;
  companySmtp: { configured: boolean; fromEmail: string | null };
  variables: Record<RhEmailTemplate, IRhEmailVariable[]>;
  updatedAt: string | null;
}

/** Body del PATCH: lo que viene cambia. smtp va completo; password vacía conserva la guardada. */
export interface RhEmailSettingsInput {
  enabled?: boolean;
  ownSmtp?: boolean;
  smtp?: {
    host: string | null;
    port: number | null;
    secure: boolean;
    user: string | null;
    password: string;
    fromName: string | null;
    fromEmail: string | null;
    replyTo: string | null;
  };
  cc?: string[];
  templates?: Partial<Record<RhEmailTemplate, IRhEmailTemplate>>;
}

/** Vista previa: asunto y HTML ya armados con datos de ejemplo. */
export interface IRhEmailPreview {
  subject: string;
  html: string;
  text: string;
}

export const MAX_RH_CC = 10;
