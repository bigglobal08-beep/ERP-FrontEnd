// Rutas y filtros de Compras. Cotizaciones y Órdenes son vistas de la misma colección; cada una con su página.
import { allValues, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import type { PurchaseStatus } from "./interface";

export const PURCHASES_MODULE = "purchase-purchase";
// Secciones de Usuarios › Permisos
export const PURCHASES_PERMISSION = "purchases-orders";
export const PURCHASE_SETTINGS_PERMISSION = "purchases-settings";
// Compras requiere Sucursales, Inventario y Proveedores
// Solo el módulo propio: los que requiere los garantiza el contrato (el back lo valida). modules trae lo que el usuario
// puede ver, y pedir aquí los demás dejaba fuera a quien no tiene permiso de Clientes o Sucursales.
export const PURCHASES_REQUIRED_MODULES = [PURCHASES_MODULE];

export const QUOTATIONS_PATH = "/app/purchases/quotations";
export const ORDERS_PATH = "/app/purchases/orders";
export const RECEIPTS_PATH = "/app/purchases/receipts";
export const RETURNS_PATH = "/app/purchases/returns";
export const PURCHASE_SETTINGS_PATH = "/app/purchases/settings";
// Plantilla y exportación a Excel (route handler que reenvía el .xlsx del API)
export const PURCHASES_DOWNLOAD_PATH = "/app/purchases/download";
export const purchasesTemplateHref = `${PURCHASES_DOWNLOAD_PATH}?kind=template`;

export type PurchaseView = "quotations" | "orders";
export const purchasePath = (view: PurchaseView) => (view === "quotations" ? QUOTATIONS_PATH : ORDERS_PATH);
// La ficha se abre en la vista que le toca según su estado (una cotización confirmada pasa a Órdenes)
export const purchaseHref = (id: string, status: PurchaseStatus) =>
  `${status === "draft" || status === "sent" || status === "cancelled" ? QUOTATIONS_PATH : ORDERS_PATH}?id=${encodeURIComponent(id)}`;
export const newQuotationHref = `${QUOTATIONS_PATH}?view_type=form`;

export const purchaseFilterGroups = (view: PurchaseView, branchFilter: FilterGroup | null, buyers: { id: string; name: string }[] = []): FilterGroup[] => [
  ...(branchFilter ? [branchFilter] : []),
  view === "quotations"
    ? {
        key: "status",
        label: "Estatus",
        options: [
          { value: "draft", label: "Borradores" },
          { value: "sent", label: "Enviadas" },
          { value: "cancelled", label: "Canceladas" },
        ],
      }
    : {
        key: "status",
        label: "Estatus",
        options: [
          { value: "pending", label: "Pendientes de recibir" },
          { value: "overdue", label: "Atrasadas" },
          { value: "confirmed", label: "Confirmadas" },
          { value: "partial", label: "Recibidas parcial" },
          { value: "done", label: "Recibidas" },
          { value: "cancelled", label: "Canceladas" },
        ],
      },
  {
    key: "buyer",
    label: "Comprador",
    options: [{ value: "me", label: "Mis compras" }, ...buyers.map((buyer) => ({ value: buyer.id, label: buyer.name }))],
  },
  ...(view === "orders" ? [{ key: "returns", label: "Devoluciones", options: [{ value: "true", label: "Con devoluciones" }] }] : []),
  {
    key: "currency",
    label: "Moneda",
    options: [
      { value: "MXN", label: "MXN" },
      { value: "USD", label: "USD" },
    ],
  },
];

export interface IPurchaseFilters {
  search?: string;
  view?: PurchaseView;
  status?: PurchaseStatus;
  pending?: boolean;
  overdue?: boolean;
  returns?: boolean;
  buyerId?: string;
  currency?: "MXN" | "USD";
  branchId?: string;
  supplierId?: string;
  folio?: string[];
  supplier?: string[];
  reference?: string[];
  product?: string[];
}

const STATUSES: PurchaseStatus[] = ["draft", "sent", "confirmed", "partial", "done", "cancelled"];

/**
 * Filtros de la URL. Sin estatus, cada vista muestra sus estados; con "Canceladas" se quita la vista (las
 * canceladas pueden venir de cualquiera de las dos).
 */
export function parsePurchaseFilters(
  params: RawSearchParams | URLSearchParams,
  view: PurchaseView,
  currentBranchId: string | null = null,
  // "Mis compras": el usuario de la sesión
  currentUserId: string | null = null,
): IPurchaseFilters {
  const one = (key: string) => allValues(params, key)[0];
  const list = (key: string) => {
    const values = allValues(params, key).filter(Boolean).slice(0, 10);
    return values.length ? values : undefined;
  };
  const status = one("status");
  const currency = one("currency");
  // Sucursal: por defecto la actual del selector; "all" = todas mis sucursales
  const branchParam = one("branchId");
  const branchId = branchParam === "all" ? undefined : branchParam || currentBranchId || undefined;
  const supplierId = one("supplierId");
  const pending = status === "pending";
  const overdue = status === "overdue";
  const buyer = one("buyer");
  const buyerId = buyer === "me" ? (currentUserId ?? undefined) : buyer;
  const validStatus = STATUSES.includes(status as PurchaseStatus) ? (status as PurchaseStatus) : undefined;
  return {
    search: one("search")?.slice(0, 100),
    view: validStatus === "cancelled" ? undefined : view,
    status: validStatus,
    pending: pending || undefined,
    overdue: overdue || undefined,
    returns: one("returns") === "true" || undefined,
    buyerId: buyerId && /^[a-f\d]{24}$/i.test(buyerId) ? buyerId : undefined,
    currency: currency === "MXN" || currency === "USD" ? currency : undefined,
    branchId: branchId && /^[a-f\d]{24}$/i.test(branchId) ? branchId : undefined,
    supplierId: supplierId && /^[a-f\d]{24}$/i.test(supplierId) ? supplierId : undefined,
    folio: list("folio"),
    supplier: list("supplier"),
    reference: list("reference"),
    product: list("product"),
  };
}

export const purchaseFiltersQuery = (filters: IPurchaseFilters) => ({ ...filters }) as Record<string, string | boolean | string[] | undefined>;
