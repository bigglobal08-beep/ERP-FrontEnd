export type DocumentSource = "client" | "sale-order" | "shipment" | "invoice" | "purchase-order";
export type TextAlign = "left" | "center" | "right" | "justify";

/** En los textos: {variable} se llena con los datos y **texto** va en negritas (igual que el back). */
export type DocumentBlock =
  | { type: "heading"; text: string; align: TextAlign }
  | { type: "text"; text: string; align: TextAlign; size: number }
  | { type: "clauses"; text: string; numbering: "number" | "ordinal" }
  | { type: "data"; rows: { label: string; value: string }[] }
  | { type: "lines"; prices: boolean; serials: boolean }
  | { type: "totals" }
  | { type: "signatures"; items: string[] }
  | { type: "space"; height: number }
  | { type: "pageBreak" };
export type BlockType = DocumentBlock["type"];

export type FieldKind = "text" | "multiline" | "number" | "money" | "date";
/** Dato que el ERP no tiene: se pide al generar. */
export interface IDocumentField {
  key: string;
  label: string;
  kind: FieldKind;
  required: boolean;
  value: string;
}

export interface DocumentContent {
  name: string;
  header: boolean;
  footer: string;
  blocks: DocumentBlock[];
  fields: IDocumentField[];
}
export interface IDesignedDocument extends DocumentContent {
  id: string;
  source: DocumentSource;
  isDefault: boolean;
  active: boolean;
  updatedAt: string;
}
export interface IDocumentGroup {
  source: DocumentSource;
  label: string;
  variables: { key: string; label: string; example: string }[];
  hasLines: boolean;
  hasPrices: boolean;
  hasSerials: boolean;
  starters: DocumentContent[];
  templates: IDesignedDocument[];
}
/** Lo que se necesita para generar un documento desde una ficha. */
export interface IAvailableDocument {
  id: string;
  name: string;
  isDefault: boolean;
  fields: IDocumentField[];
}

export const BLOCK_LABELS: Record<BlockType, string> = {
  heading: "Título",
  text: "Texto",
  clauses: "Cláusulas",
  data: "Tabla de datos",
  lines: "Productos",
  totals: "Totales",
  signatures: "Firmas",
  space: "Espacio",
  pageBreak: "Salto de página",
};
export const FIELD_KINDS: { value: FieldKind; label: string }[] = [
  { value: "text", label: "Texto" },
  { value: "multiline", label: "Texto largo" },
  { value: "number", label: "Número" },
  { value: "money", label: "Importe" },
  { value: "date", label: "Fecha" },
];

/** Variables que da un campo: el importe también en letra y la fecha también con el mes en letra. */
export const fieldVariables = ({ key, label, kind }: IDocumentField) => [
  { key, label, example: "" },
  ...(kind === "money" ? [{ key: `${key}_letra`, label: `${label}, en letra`, example: "" }] : []),
  ...(kind === "date" ? [{ key: `${key}_larga`, label: `${label}, con el mes en letra`, example: "" }] : []),
];

/** "Meses de garantía" -> "meses_de_garantia". */
export const variableKey = (label: string) =>
  label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^[^a-z]+|_+$/g, "")
    .slice(0, 40)
    .replace(/_+$/, "");

export const DESIGNER_PREVIEW_PATH = "/app/settings/document-formats/designer-preview";
export const GENERATE_PATH = "/app/documents/generate";
