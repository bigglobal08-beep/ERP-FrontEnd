// Correos salientes de RH (Configuración → Correos). Misma forma que IEmployeeEmailSettings del back.

/** Campo de permiso de admin-employees-config: oculto = sin pestaña (el GET responde 403). */
export const EMAILS_FIELD = "emails";

/** Tipos de incidencia de la tabla de Aprobadores: cada uno tiene correo de firma pendiente y de resultado. */
export const RH_EMAIL_INCIDENCES = ["permissions", "vacations", "overtime", "penalties", "certificates", "absences"] as const;
export type RhEmailIncidence = (typeof RH_EMAIL_INCIDENCES)[number];

/** Correos que manda RH: documento por vencer y, por incidencia, firma pendiente (<tipo>Signature) y resultado (<tipo>Result). */
export const RH_EMAIL_TEMPLATES = [
  "docExpiring",
  ...RH_EMAIL_INCIDENCES.flatMap((kind) => [`${kind}Signature`, `${kind}Result`] as const),
] as const;
export type RhEmailTemplate = "docExpiring" | `${RhEmailIncidence}Signature` | `${RhEmailIncidence}Result`;

/** Para quién es cada correo de incidencia (null = documento por vencer). */
export const templateAudience = (template: RhEmailTemplate): "signature" | "result" | null =>
  template.endsWith("Signature") ? "signature" : template.endsWith("Result") ? "result" : null;

export const TEMPLATE_AUDIENCE_TEXT = {
  signature: "Le llega a cada persona que puede firmar (quien tenga cargo en el departamento, Dirección, RH o alternos)",
  result: "Le llega al empleado cuando su solicitud se autoriza, se aprueba, se rechaza o se elimina",
} as const;

/** Grupo de plantillas de la pantalla (Expediente, Permisos, Vacaciones...), en el orden del back. */
export interface IRhEmailGroup {
  key: string;
  label: string;
  templates: RhEmailTemplate[];
}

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

/** Imagen de la firma de RH. */
export interface IRhSignatureImage {
  id: string;
  // Firmada, caduca en 1 hora
  url: string | null;
  contentType: string;
  // Ancho en el correo, en pixeles (el alto sale proporcional)
  width: number;
  // Tamaño real de la imagen
  pixelWidth: number;
  pixelHeight: number;
}

export interface IRhEmailSettings {
  enabled: boolean;
  // Servidor propio de RH, aparte del correo del ERP (Ajustes › Correo). La contraseña nunca llega: hasPassword dice si hay una guardada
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
  // Firma de todos los correos de RH: va después del texto de cada plantilla
  signatureText: string;
  signatureImages: IRhSignatureImage[];
  templates: Record<RhEmailTemplate, IRhEmailTemplate>;
  // Texto de fábrica (botón "Restaurar texto de fábrica")
  defaultTemplates: Record<RhEmailTemplate, IRhEmailTemplate>;
  variables: Record<RhEmailTemplate, IRhEmailVariable[]>;
  // Nombre de cada plantilla, ej. "Vacaciones: firma pendiente"
  labels: Record<RhEmailTemplate, string>;
  groups: IRhEmailGroup[];
  updatedAt: string | null;
}

/** Body del PATCH: lo que viene cambia. smtp va completo; password vacía conserva la guardada. */
export interface RhEmailSettingsInput {
  enabled?: boolean;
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
  // Vacío la quita. Las imágenes no van aquí: se guardan en sus propias rutas
  signatureText?: string;
  templates?: Partial<Record<RhEmailTemplate, IRhEmailTemplate>>;
}

/** Vista previa: asunto y HTML ya armados con datos de ejemplo. */
export interface IRhEmailPreview {
  subject: string;
  html: string;
  text: string;
}

export const MAX_RH_CC = 10;

// Firma: mismos topes que el back (helpers/employee-emails)
export const MAX_SIGNATURE_TEXT = 1000;
export const MAX_SIGNATURE_IMAGES = 3;
export const SIGNATURE_IMAGE_TYPES = ["image/png", "image/jpeg"];
export const MAX_SIGNATURE_IMAGE_BYTES = 2 * 1024 * 1024;
export const SIGNATURE_IMAGE_WIDTH = { min: 20, max: 600 };
