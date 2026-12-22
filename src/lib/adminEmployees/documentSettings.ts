// Formatos de incidencias (logos y textos de los PDF). Misma forma que IDocumentSettingsView del back.

export const LOGO_SLOTS = ["primary", "secondary"] as const;
export type LogoSlot = (typeof LOGO_SLOTS)[number];

// deviceWaiver = responsiva de equipo (Dispositivos)
export const DOCUMENT_FORMATS = [
  "permissions",
  "vacations",
  "vacationReceipt",
  "overtime",
  "penalties",
  "certificates",
  "absenceActs",
  "deviceWaiver",
] as const;
export type DocumentFormat = (typeof DOCUMENT_FORMATS)[number];

export const DOCUMENT_TEXT_FIELDS = ["title", "intro", "closing", "footer"] as const;
export type DocumentTextField = (typeof DOCUMENT_TEXT_FIELDS)[number];
export type IDocumentTexts = Record<DocumentTextField, string>;

export interface IDocumentLogo {
  slot: LogoSlot;
  configured: boolean;
  // Firmada, caduca en 1 hora
  url: string | null;
  // Caja máxima en puntos PDF (la hoja carta mide 612 x 792)
  width: number;
  height: number;
  pixelWidth: number | null;
  pixelHeight: number | null;
  // Poca resolución para su caja
  warning: string | null;
  updatedAt: string | null;
}

export interface IDocumentFormat {
  key: DocumentFormat;
  label: string;
  texts: IDocumentTexts;
  defaults: IDocumentTexts;
  customized: Record<DocumentTextField, boolean>;
  variables: { key: string; label: string }[];
}

export interface IDocumentSettings {
  logos: Record<LogoSlot, IDocumentLogo>;
  formats: IDocumentFormat[];
  limits: {
    logo: { width: { min: number; max: number }; height: { min: number; max: number }; maxBytes: number; types: string[] };
    texts: Record<DocumentTextField, number>;
  };
}

// null en un campo: regresa al texto del sistema
export type DocumentFormatInput = Partial<Record<DocumentTextField, string | null>>;

// Mismos topes que el back (helpers/document-settings): se revisan antes de mandar la imagen
export const LOGO_TYPES = ["image/png", "image/jpeg"];
export const MAX_LOGO_BYTES = 2 * 1024 * 1024;

// Campo "documents" de la sección admin-employees-config
export const DOCUMENTS_FIELD = "documents";

// Route handler que reenvía el PDF de vista previa con la sesión de la cookie
export const DOCUMENT_PREVIEW_PATH = "/app/admin-employees/configSystem/preview";

export const isLogoSlot = (value: string): value is LogoSlot => (LOGO_SLOTS as readonly string[]).includes(value);
export const isDocumentFormat = (value: string): value is DocumentFormat => (DOCUMENT_FORMATS as readonly string[]).includes(value);
