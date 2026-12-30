"use client";

import { LayoutGrid } from "lucide-react";
import { DynamicIcon, iconNames, type IconName } from "lucide-react/dynamic";

const CLASS = "size-4 shrink-0";
const KNOWN = new Set<string>(iconNames);

const Fallback = () => <LayoutGrid className={CLASS} aria-hidden="true" />;

/**
 * Ícono por defecto de cada módulo (por su clave) y de cada pantalla (por su ruta), para que el menú tenga íconos
 * aunque en el admin no se haya capturado la "Clase del ícono". Lo capturado en el admin siempre manda.
 */
const MODULE_ICONS: Record<string, IconName> = {
  "branches-tenants": "building-2",
  "catalog-inventory": "warehouse",
  products: "package",
  "catalog-clients": "contact",
  "catalog-suppliers": "factory",
  "purchase-purchase": "shopping-cart",
  "sale-sale": "store",
  invoicing: "receipt-text",
  fleet: "truck",
  "users-for-tenants": "users",
  "admin-employees": "briefcase-business",
  "ai-chat": "bot-message-square",
};

const ROUTE_ICONS: Record<string, IconName> = {
  // Compras
  "/app/purchases/quotations": "file-pen-line",
  "/app/purchases/orders": "clipboard-list",
  "/app/purchases/receipts": "package-check",
  "/app/purchases/returns": "package-x",
  // Ventas
  "/app/sales/quotations": "file-pen-line",
  "/app/sales/orders": "clipboard-list",
  "/app/sales/shipments": "truck",
  "/app/sales/returns": "undo-2",
  "/app/sales/logistics": "route",
  "/app/sales/my-deliveries": "map-pin-check",
  // Inventario
  "/app/inventory/warehouses": "warehouse",
  "/app/inventory/stock": "boxes",
  // Facturación
  "/app/invoicing/customer-invoices": "receipt-text",
  "/app/invoicing/customer-credit-notes": "file-minus",
  "/app/invoicing/customer-payments": "hand-coins",
  "/app/invoicing/receivables": "wallet",
  "/app/invoicing/customer-advances": "coins",
  "/app/invoicing/statements": "scroll-text",
  "/app/invoicing/supplier-invoices": "file-input",
  "/app/invoicing/supplier-credit-notes": "file-minus",
  "/app/invoicing/supplier-payments": "banknote-arrow-down",
  "/app/invoicing/payables": "landmark",
  // Flota
  "/app/fleet/vehicles": "truck",
  "/app/fleet/trailers": "container",
  "/app/fleet/drivers": "id-card",
  // Catálogos
  "/app/products/products": "package",
  "/app/products/taxes": "percent",
  "/app/products/uom": "ruler",
  "/app/clients/clients": "contact",
  "/app/suppliers/suppliers": "factory",
  "/app/branches/branches": "building-2",
  "/app/users/users": "users",
  // Empleados
  "/app/admin-employees/employees": "users-round",
  "/app/admin-employees/expiring-documents": "file-clock",
  "/app/admin-employees/attendance": "fingerprint",
  "/app/admin-employees/absences": "user-x",
  "/app/admin-employees/vacations": "plane",
  "/app/admin-employees/permits": "file-clock",
  "/app/admin-employees/overtime": "timer",
  "/app/admin-employees/disabilities": "accessibility",
  "/app/admin-employees/checkers": "tablet-smartphone",
  "/app/admin-employees/checker-notices": "megaphone",
  "/app/admin-employees/visitors": "id-card-lanyard",
  "/app/admin-employees/roll-calls": "siren",
  "/app/admin-employees/wages": "banknote",
  "/app/admin-employees/participation-in-reports": "user-check",
  "/app/admin-employees/employee-permissions": "shield-check",
  "/app/admin-employees/devices": "monitor-smartphone",
  "/app/admin-employees/directory": "book-user",
  "/app/admin-employees/departments": "briefcase-business",
  "/app/admin-employees/org-chart": "network",
  "/app/admin-employees/statistics": "chart-column",
  "/app/admin-employees/configSystem": "settings",
};

// Lo que no está en la lista: por la última parte de la ruta (ej. cualquier .../settings)
const SEGMENT_ICONS: Record<string, IconName> = { settings: "settings", configSystem: "settings" };

function defaultIcon(moduleKey?: string | null, href?: string | null): IconName | null {
  if (moduleKey && MODULE_ICONS[moduleKey]) return MODULE_ICONS[moduleKey];
  const path = href?.split("?")[0] ?? "";
  if (ROUTE_ICONS[path]) return ROUTE_ICONS[path];
  return SEGMENT_ICONS[path.split("/").pop() ?? ""] ?? null;
}

// El nombre viene de "Clase del ícono" (como en lucide.dev, ej. user-round-star).
// DynamicIcon carga solo ese ícono; sin nombre válido se usa el de su módulo o su ruta, y si no, el de siempre.
export function MenuIcon({ name, moduleKey, href }: { name?: string | null; moduleKey?: string | null; href?: string | null }) {
  const typed = name?.trim().toLowerCase() ?? "";
  const key = KNOWN.has(typed) ? (typed as IconName) : defaultIcon(moduleKey, href);
  if (!key) return <Fallback />;
  return <DynamicIcon name={key} className={CLASS} aria-hidden="true" fallback={Fallback} />;
}
