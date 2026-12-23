// Importación por plantilla (Excel): lo que responde el back al revisar y al confirmar un archivo.
// Es el mismo formato para cualquier módulo que importe (Productos, Clientes...).

/** Tope del archivo; el back responde 413 arriba de esto. */
export const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
export const XLSX_TYPE = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

export interface IImportIssue {
  sheet: string;
  // null: el error es de todo el producto o del archivo
  row: number | null;
  column: string | null;
  message: string;
}

export type ImportAction = "create" | "update" | "unchanged";

export interface IImportItem {
  // Lo que identifica al registro: SKU (productos) o key (código de cliente...)
  sku?: string;
  key?: string;
  name: string;
  action: ImportAction;
  row: number | null;
}

export interface IImportSummary {
  creates: number;
  updates: number;
  unchanged: number;
  // Renglones de las hojas de detalle (dependen del módulo)
  priceRows?: number;
  packagingRows?: number;
  contactRows?: number;
  addressRows?: number;
  // Compras: renglones del archivo
  lineRows?: number;
  errors: IImportIssue[];
  // Errores que no vienen en la lista (el back manda los primeros 200)
  moreErrors: number;
  items: IImportItem[];
  moreItems: number;
  // Avisos que no impiden guardar pero hay que confirmar (hoy: carga inicial sobre productos con existencia)
  warnings?: IImportIssue[];
  moreWarnings?: number;
}

export const importActionLabel: Record<ImportAction, string> = {
  create: "Alta",
  update: "Cambio",
  unchanged: "Sin cambios",
};
