import { employeeConfigTabHref } from "@/lib/adminEmployees/routes";
import { INVOICING_SETTINGS_PATH } from "@/lib/invoices/routes";
import { SALE_SETTINGS_PATH } from "@/lib/sales/routes";
import type { WhatsappModule, WhatsappTarget } from "./interface";

/** La misma ruta en el panel de GI y en la empresa: el proxy las separa por host. */
export const WHATSAPP_SETTINGS_PATH = "/app/settings/whatsapp";

/** Permisos del panel de GI (en las empresas solo entra el dueño). */
export const GI_WHATSAPP_PERMISSIONS = {
  viewCard: "view-card.settings.whatsapp",
  list: "list.settings.whatsapp",
  create: "create.settings.whatsapp",
  update: "update.settings.whatsapp",
} as const;

/** Pestaña WhatsApp en la configuración de cada módulo de la empresa. */
export const WHATSAPP_MODULE_TABS: { module: Exclude<WhatsappModule, "admin">; label: string; href: string }[] = [
  { module: "admin-employees", label: "Administración de empleados", href: employeeConfigTabHref("whatsapp") },
  { module: "sale-sale", label: "Ventas", href: `${SALE_SETTINGS_PATH}?tab=whatsapp` },
  { module: "invoicing", label: "Facturación", href: `${INVOICING_SETTINGS_PATH}?tab=whatsapp` },
];

/** Dónde se elige la plantilla de ese documento. */
export const targetSettingsHref = (target: WhatsappTarget) =>
  `${target.kind === "saleOrder" ? SALE_SETTINGS_PATH : INVOICING_SETTINGS_PATH}?tab=whatsapp`;
