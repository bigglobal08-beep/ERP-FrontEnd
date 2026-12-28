import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import type { ITenantUser } from "@/lib/tenantAuth/interface";

// El permiso va en la Configuración de cada módulo (operación documentFormats del catálogo del back)
const CANVAS_SECTIONS = ["sales-settings", "purchases-settings", "inventory-settings"];
const SECTIONS = [...CANVAS_SECTIONS, "invoicing-settings"];

/** Administra los formatos o los documentos propios de algún módulo; el back regresa solo los suyos. */
export const managesDocumentFormats = (user: Pick<ITenantUser, "role" | "permissions">) =>
  SECTIONS.some((section) => canOperate(moduleAccess(user, section), "documentFormats", "update"));

/** Administra algún formato del Diseñador: documentos de Ventas o Compras, o etiquetas. */
export const managesCanvasFormats = (user: Pick<ITenantUser, "role" | "permissions">) =>
  CANVAS_SECTIONS.some((section) => canOperate(moduleAccess(user, section), "documentFormats", "update"));
