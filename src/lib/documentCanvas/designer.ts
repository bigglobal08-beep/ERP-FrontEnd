import type { ActionResponse } from "@/lib/definitions";
import type { CanvasElementType, CanvasLayout, CanvasZone, DesignerType, ICanvasImage } from "./interface";

/** Contenido de un formato al crearlo o editarlo. */
type CanvasBody = { name: string; layout: CanvasLayout };

/**
 * Lo que distingue a cada diseñador (Ajustes y RH). El editor es el mismo: aquí van sus rutas, los elementos que
 * ofrece y sus textos, para que no se mezclen los documentos de uno con los del otro.
 */
export interface CanvasDesigner {
  create(type: DesignerType, body: CanvasBody): Promise<ActionResponse<unknown>>;
  update(id: string, body: Partial<CanvasBody> & { active?: boolean }): Promise<ActionResponse<unknown>>;
  /** id null = el del sistema. */
  setDefault(type: DesignerType, id: string | null): Promise<ActionResponse<unknown>>;
  uploadImage(formData: FormData): Promise<ActionResponse<ICanvasImage>>;
  discardImage(key: string): Promise<ActionResponse<unknown>>;
  /** Route handler que regresa el PDF de ejemplo. */
  previewPath: string;
  /** Elementos de la paleta; la imagen va siempre. */
  palette: Exclude<CanvasElementType, "image">[];
  /**
   * RH: hoja sin tabla de renglones, con datos, firmas y logo secundario; los elementos que crecen empujan en el lienzo
   * a los de abajo. false = documentos comerciales, fiscales y etiquetas.
   */
  employee: boolean;
  zoneHints: Record<CanvasZone, string>;
  /** Avisos de lo obligatorio. tag = junto a cada variable obligatoria. */
  required: { missing: string; complete: string; keep: string; tag: string };
}
