import { canOperate, moduleAccess } from "@/lib/tenantAuth/access";
import type { ITenantUser } from "@/lib/tenantAuth/interface";

// El permiso va en la Configuración de cada módulo (operación emailTemplates del catálogo del back)
const SECTIONS = ["sales-settings", "purchases-settings", "invoicing-settings", "fleet-settings"];

/** Administra las plantillas de correo de algún módulo; el back regresa solo las de los suyos. */
export const managesEmailTemplates = (user: Pick<ITenantUser, "role" | "permissions">) =>
  SECTIONS.some((section) => canOperate(moduleAccess(user, section), "emailTemplates", "update"));
