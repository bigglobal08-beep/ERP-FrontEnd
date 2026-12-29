export type EmailTemplateType =
  | "sale-quotation"
  | "sale-order"
  | "purchase-quotation"
  | "purchase-order"
  | "invoice"
  | "credit-note"
  | "payment"
  | "statement"
  | "waybill"
  | "sale-on-route";

/** Plantilla ya llena con los datos del documento (diálogo de envío). id null = la original del sistema. */
export interface IFilledEmailTemplate {
  id: string | null;
  name: string;
  isDefault: boolean;
  subject: string;
  body: string;
}

/** Lo que carga el diálogo de envío de un documento. */
export interface IDocumentEmailInfo {
  configured: boolean;
  to: string[];
  /** La predeterminada primero. */
  templates: IFilledEmailTemplate[];
}

export type DocumentEmailInput = { to: string[]; cc: string[]; subject: string; body: string };

export interface IEmailTemplate {
  id: string;
  type: EmailTemplateType;
  name: string;
  subject: string;
  body: string;
  isDefault: boolean;
  active: boolean;
  updatedAt: string;
}

export interface IEmailTemplateGroup {
  type: EmailTemplateType;
  label: string;
  /** Módulo: Ventas, Compras... */
  group: string;
  variables: { key: string; label: string; example: string }[];
  system: { name: string; subject: string; body: string };
  templates: IEmailTemplate[];
}

export type EmailTemplateText = { type: EmailTemplateType; subject: string; body: string };
