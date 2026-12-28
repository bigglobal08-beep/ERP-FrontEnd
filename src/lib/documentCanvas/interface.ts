import type { CommercialFormat } from "@/lib/documentFormats/interface";

// Formatos diseñados en el lienzo. Medidas en puntos (72 por pulgada) desde la esquina superior izquierda de su zona.

/** Etiquetas: una hoja del tamaño de la etiqueta por pieza; solo usan la zona Inicio. */
export type LabelFormat = "label-product" | "label-location";
/** Comprobantes del SAT: lo obligatorio (required* del grupo) no se puede quitar. */
export type FiscalFormat = "invoice" | "waybill";
export type CanvasType = CommercialFormat | FiscalFormat | LabelFormat;
export const isLabelType = (type: CanvasType): type is LabelFormat => type.startsWith("label-");

export type CanvasAlign = "left" | "center" | "right";
/** "brand" = el color de la empresa; si no, #RRGGBB. */
export type CanvasColor = string;

export interface CanvasBox {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Variable: el elemento solo sale si tiene dato. */
  onlyIf?: string;
}
export type CanvasElement = CanvasBox &
  (
    | { type: "text"; text: string; size: number; bold: boolean; align: CanvasAlign; color: CanvasColor; /** Achica la letra hasta que quepa en su caja. */ shrink?: boolean }
    | { type: "barcode"; value: string; showText: boolean }
    | { type: "qr"; value: string }
    | { type: "logo"; align: CanvasAlign }
    /** Imagen propia de la empresa; key = su archivo en el servidor. */
    | { type: "image"; key: string; align: CanvasAlign }
    | { type: "line"; color: CanvasColor }
    | { type: "rect"; fill: CanvasColor | null; border: CanvasColor | null }
    | { type: "totals"; size: number; fill: CanvasColor | null }
    /** QR, sellos, cadena original y leyenda del SAT. */
    | { type: "fiscal"; size: number }
    /** Carta Porte: orígenes y destinos. */
    | { type: "places"; size: number; fill: CanvasColor | null }
  );
export type CanvasElementType = CanvasElement["type"];

export interface CanvasBand {
  height: number;
  elements: CanvasElement[];
}

export type CanvasColumnKey =
  | "index"
  | "sku"
  | "satProductKey"
  | "description"
  | "quantity"
  | "unit"
  | "satUnitKey"
  | "unitPrice"
  | "discount"
  | "taxes"
  | "subtotal"
  | "order"
  | "weight"
  | "hazard"
  | "route";
export interface CanvasColumn {
  key: CanvasColumnKey;
  label: string;
  width: number;
  align: CanvasAlign;
}
export interface CanvasTable {
  x: number;
  size: number;
  headerFill: CanvasColor | null;
  borders: "none" | "rows" | "grid";
  striped: boolean;
  columns: CanvasColumn[];
}

export const CANVAS_ZONES = ["header", "intro", "closing", "footer"] as const;
export type CanvasZone = (typeof CANVAS_ZONES)[number];
export interface CanvasLayout {
  page: { width: number; height: number };
  zones: Record<CanvasZone, CanvasBand>;
  table: CanvasTable;
}

export interface ICanvasFormat {
  id: string;
  type: CanvasType;
  name: string;
  layout: CanvasLayout;
  isDefault: boolean;
  active: boolean;
  updatedAt: string;
}
/** Imagen recién subida. */
export interface ICanvasImage {
  key: string;
  url: string | null;
  width: number;
  height: number;
}
/** Un documento (cotización, pedido...) con sus formatos. */
export interface ICanvasGroup {
  type: CanvasType;
  label: string;
  group: string;
  variables: { key: string; label: string }[];
  /** Columnas que admiten sus renglones. */
  columns: CanvasColumnKey[];
  /** Lo que el diseño no puede dejar de llevar; el back lo exige al guardar. */
  requiredColumns: CanvasColumnKey[];
  requiredElements: { type: CanvasElementType; label: string; zones: CanvasZone[]; minWidth: number }[];
  /** Van en Inicio o Cierre y sin condición: ahí un texto largo crece en vez de cortarse. */
  requiredVariables: string[];
  /** Copia del formato del sistema: punto de partida. */
  starter: CanvasLayout;
  /** Valor de ejemplo de cada variable. */
  examples: Record<string, string>;
  canvases: ICanvasFormat[];
  /** Liga de cada imagen que usan los formatos: caduca en 1 hora. */
  images: Record<string, string | null>;
}

/** Qué está seleccionado en el editor. null = la hoja. */
export type CanvasSelection = { kind: "element"; zone: CanvasZone; index: number } | { kind: "table" } | null;

export const ZONE_INFO: Record<CanvasZone, { label: string; hint: string }> = {
  header: { label: "Encabezado", hint: "En todas las páginas" },
  intro: { label: "Inicio", hint: "Solo en la primera página, antes de los renglones" },
  closing: { label: "Cierre", hint: "Después del último renglón" },
  footer: { label: "Pie", hint: "En todas las páginas" },
};
export const ELEMENT_LABELS: Record<CanvasElementType, string> = { text: "Texto", logo: "Logo", image: "Imagen", line: "Línea", rect: "Recuadro", totals: "Totales", barcode: "Código de barras", qr: "QR", fiscal: "Sellos y QR del SAT", places: "Orígenes y destinos" };
export const COLUMN_LABELS: Record<CanvasColumnKey, string> = {
  index: "Número",
  sku: "SKU",
  satProductKey: "Clave SAT",
  description: "Descripción",
  quantity: "Cantidad",
  unit: "Unidad",
  satUnitKey: "Unidad SAT",
  unitPrice: "Precio unitario",
  discount: "Descuento",
  taxes: "Impuestos",
  subtotal: "Importe",
  order: "Pedido",
  weight: "Peso (kg)",
  hazard: "Material peligroso",
  route: "Origen > destino",
};

export const CANVAS_PREVIEW_PATH = "/app/settings/document-formats/canvas-preview";

/** Opción para abrir un PDF: "system" o el id de un formato diseñado. */
export interface IPdfFormat {
  id: string;
  name: string;
  isDefault: boolean;
}
