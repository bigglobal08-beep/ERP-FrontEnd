export const COMMERCIAL_FORMATS = ["sale-quotation", "sale-order", "purchase-quotation", "purchase-order"] as const;
export type CommercialFormat = (typeof COMMERCIAL_FORMATS)[number];
export const isCommercialFormat = (value: string): value is CommercialFormat => (COMMERCIAL_FORMATS as readonly string[]).includes(value);

/** Lo que se guarda de un formato. */
export interface DocumentFormatInput {
  options: Record<string, boolean>;
  terms: string;
  footer: string;
}
export interface IDocumentFormat extends DocumentFormatInput {
  type: CommercialFormat;
  label: string;
  group: string;
}
export interface IDocumentBrand {
  hasLogo: boolean;
  /** URL firmada: caduca en 1 hora. */
  logoUrl: string | null;
  color: string;
  editable: boolean;
}
export interface IDocumentFormats {
  brand: IDocumentBrand;
  options: { key: string; label: string }[];
  limits: { terms: number; footer: number };
  /** Solo los que el usuario puede cambiar. */
  formats: IDocumentFormat[];
}

export const FORMAT_PREVIEW_PATH = "/app/settings/document-formats/preview";
