// Importación por plantilla (Excel): lo que responde el back al revisar y al confirmar un archivo.
// Es el mismo formato para cualquier módulo que importe (hoy Productos).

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
  sku: string;
  name: string;
  action: ImportAction;
  row: number | null;
}

export interface IImportSummary {
  creates: number;
  updates: number;
  unchanged: number;
  priceRows: number;
  packagingRows: number;
  errors: IImportIssue[];
  // Errores que no vienen en la lista (el back manda los primeros 200)
  moreErrors: number;
  items: IImportItem[];
  moreItems: number;
}

export const importActionLabel: Record<ImportAction, string> = {
  create: "Alta",
  update: "Cambio",
  unchanged: "Sin cambios",
};
