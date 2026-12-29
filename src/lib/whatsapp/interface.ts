// WhatsApp con la cuenta de Meta de GI Administración o de cada empresa (ERP-Backend: interfaces/IWhatsapp.ts)
import type { InvoiceKind } from "@/lib/invoices/interface";

/** De quién es la cuenta: GI Administración o la empresa de la sesión. */
export type WhatsappScope = "admin" | "tenant";
export type WhatsappModule = "admin" | "admin-employees" | "sale-sale" | "invoicing";
export type WhatsappKind = "rhIncidence" | "rhDocExpiring" | "saleOrder" | "invoice" | "payment" | "statement" | "company";

export interface IWhatsappSettings {
  enabled: boolean;
  phoneNumberId: string;
  wabaId: string;
  hasToken: boolean;
  tokenExpiresAt: string | null;
  /** false = Meta no dijo si vence. */
  tokenExpiryKnown: boolean;
  phone: { display: string; name: string };
  verifiedAt: string;
  updatedAt: string;
}

/** token vacío = conservar el guardado. */
export interface WhatsappSettingsInput {
  enabled: boolean;
  phoneNumberId: string;
  wabaId: string;
  token: string;
}

export interface IWhatsappTemplate {
  id: string;
  metaId: string;
  name: string;
  language: string;
  /** UTILITY, MARKETING, AUTHENTICATION. */
  category: string;
  /** APPROVED, PENDING, REJECTED, PAUSED, DISABLED... */
  status: string;
  rejectedReason: string | null;
  header: "none" | "document" | "text" | "other";
  /** Con {{1}}, {{2}}... */
  body: string;
  footer: string | null;
  paramCount: number;
  /** Por qué el ERP no la puede mandar. */
  unsupported: string | null;
  /** null = no se creó en el ERP. */
  kind: WhatsappKind | null;
  params: string[] | null;
  /** Aprobada y compatible. */
  sendable: boolean;
  /** El texto con ejemplos. */
  preview: string;
  usedBy: { event: string; label: string }[];
  createdAt: string;
  updatedAt: string;
}

export interface WhatsappTemplateInput {
  kind: WhatsappKind;
  name: string;
  language: string;
  category: string;
  /** Con variables entre llaves: "Hola {cliente}, ...". */
  body: string;
  footer: string | null;
  withDocument: boolean;
}

export interface IWhatsappEvent {
  event: string;
  module: WhatsappModule;
  kind: WhatsappKind;
  label: string;
  description: string;
  /** auto = sale solo; manual = con el botón del documento. */
  mode: "auto" | "manual";
  document: boolean;
  enabled: boolean;
  templateId: string | null;
  params: string[];
  ready: boolean;
}

export interface WhatsappEventInput {
  enabled: boolean;
  templateId: string | null;
  /** Solo para plantillas que no se crearon en el ERP. */
  params?: string[];
}

export interface IWhatsappVariable {
  /** Puede llevar punto ("empleado.apellido"). Se inserta tal cual: {empleado.apellido} */
  key: string;
  /** Nombre completo: "Apellido (Empleado de la incidencia)". */
  label: string;
  /** Nombre corto, para mostrarlo dentro de su origen: "Apellido". */
  name: string;
  /** De dónde sale: "Empleado de la incidencia", "Vacaciones", "Cliente"... */
  source: string;
  example: string;
  /** Únicos avisos que tienen el dato (IWhatsappEvent.event); null = todos los de su tipo. */
  events: string[] | null;
}

export interface IWhatsappKindInfo {
  kind: WhatsappKind;
  module: WhatsappModule;
  label: string;
  /** Permite withDocument. */
  document: boolean;
  variables: IWhatsappVariable[];
  suggestion: { name: string; body: string };
}

export interface IWhatsappEvents {
  configured: boolean;
  enabled: boolean;
  events: IWhatsappEvent[];
  kinds: IWhatsappKindInfo[];
}

export interface IWhatsappMessage {
  id: string;
  at: string;
  module: WhatsappModule;
  /** "test" en las pruebas. */
  event: string;
  label: string;
  to: string;
  template: string;
  /** true = Meta lo aceptó; no confirma que se entregó. */
  ok: boolean;
  messageId: string | null;
  error: string | null;
  ref: { type: string; id: string } | null;
  /** null = automático. */
  by: string | null;
}

/** GET .../{id}/whatsapp de un documento. */
export interface IWhatsappDocumentInfo {
  ready: boolean;
  reason: string | null;
  phones: { name: string; phone: string }[];
  history: IWhatsappMessage[];
}

/** Documento que se manda. En el estado de cuenta, id es el del cliente y va el periodo en pantalla. */
export type WhatsappTarget =
  | { kind: "saleOrder" | InvoiceKind | "payment"; id: string }
  | { kind: "statement"; id: string; from: string; to: string };
