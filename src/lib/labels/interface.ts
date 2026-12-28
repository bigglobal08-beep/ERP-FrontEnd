export const LABELS_PRINT_PATH = "/app/labels/print";
/** Tope por impresión (MAX_LABELS en el back). */
export const MAX_LABELS = 1000;

/** Renglón para imprimir: un producto (con su lote o serie) o una ubicación. */
export interface LabelRow {
  /** Producto o ubicación. */
  id: string;
  name: string;
  /** Texto chico: SKU, lote, almacén... */
  detail?: string;
  copies: number;
  lot?: string | null;
  serial?: string | null;
  /** YYYY-MM-DD */
  expiry?: string | null;
}
