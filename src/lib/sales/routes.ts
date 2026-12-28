// Rutas y filtros de Ventas. Cotizaciones y Pedidos son vistas de la misma colección; cada una con su página.
import { allValues, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";
import type { IShippingMethod, SaleDeliveryStatus, SaleStatus } from "./interface";

export const SALES_MODULE = "sale-sale";
// Secciones de Usuarios › Permisos
export const SALES_PERMISSION = "sales-orders";
export const SALE_SETTINGS_PERMISSION = "sales-settings";
// Ventas requiere Sucursales, Inventario y Clientes
// Solo el módulo propio: los que requiere los garantiza el contrato (el back lo valida). modules trae lo que el usuario
// puede ver, y pedir aquí los demás dejaba fuera a quien no tiene permiso de Clientes o Sucursales.
export const SALES_REQUIRED_MODULES = [SALES_MODULE];

export const SALE_QUOTATIONS_PATH = "/app/sales/quotations";
export const SALE_ORDERS_PATH = "/app/sales/orders";
export const SALE_RETURNS_PATH = "/app/sales/returns";
export const SALE_SETTINGS_PATH = "/app/sales/settings";
// Surtido y envíos: ?tab=topick (Por surtir) | shipments; ?id= ficha del envío
export const SALE_SHIPMENTS_PATH = "/app/sales/shipments";
export const SALE_SHIPMENTS_PERMISSION = "sales-shipments";
export const shipmentHref = (id: string) => `${SALE_SHIPMENTS_PATH}?id=${encodeURIComponent(id)}`;
// Plantilla y exportación a Excel (route handler que reenvía el .xlsx del API)
export const SALES_DOWNLOAD_PATH = "/app/sales/download";
export const salesTemplateHref = `${SALES_DOWNLOAD_PATH}?kind=template`;

export type SaleView = "quotations" | "orders";
export const salePath = (view: SaleView) => (view === "quotations" ? SALE_QUOTATIONS_PATH : SALE_ORDERS_PATH);
// La ficha se abre en la vista que le toca según su estado (una cotización confirmada pasa a Pedidos)
export const saleHref = (id: string, status: SaleStatus) =>
  `${status === "draft" || status === "sent" || status === "cancelled" ? SALE_QUOTATIONS_PATH : SALE_ORDERS_PATH}?id=${encodeURIComponent(id)}`;
export const newSaleQuotationHref = `${SALE_QUOTATIONS_PATH}?view_type=form`;

export const saleFilterGroups = (
  view: SaleView,
  branchFilter: FilterGroup | null,
  salespeople: { id: string; name: string }[] = [],
  shippingMethods: IShippingMethod[] = [],
): FilterGroup[] => [
  ...(branchFilter ? [branchFilter] : []),
  view === "quotations"
    ? {
        key: "status",
        label: "Estatus",
        options: [
          { value: "draft", label: "Borradores" },
          { value: "sent", label: "Enviadas" },
          { value: "expired", label: "Vencidas" },
          { value: "cancelled", label: "Canceladas" },
        ],
      }
    : {
        key: "status",
        label: "Estatus",
        options: [
          { value: "confirmed", label: "Confirmados" },
          { value: "partial_invoiced", label: "Facturados parcial" },
          { value: "invoiced", label: "Facturados" },
          { value: "cancelled", label: "Cancelados" },
        ],
      },
  ...(view === "orders"
    ? [
        {
          key: "delivery",
          label: "Entrega",
          options: [
            { value: "pending", label: "Pendientes de entregar" },
            { value: "overdue", label: "Atrasados" },
            { value: "backorder", label: "Con backorder" },
            { value: "partial", label: "Entregados parcial" },
            { value: "delivered", label: "Entregados" },
          ],
        },
      ]
    : []),
  {
    key: "salesperson",
    label: "Vendedor",
    options: [{ value: "me", label: "Mis clientes" }, ...salespeople.map((person) => ({ value: person.id, label: person.name }))],
  },
  {
    key: "attended",
    label: "Atendió",
    options: [{ value: "me", label: "Mis ventas (atendidas por mí)" }, ...salespeople.map((person) => ({ value: person.id, label: person.name }))],
  },
  ...(shippingMethods.length
    ? [{ key: "shipping", label: "Forma de envío", options: shippingMethods.map((method) => ({ value: method.id, label: method.name })) }]
    : []),
  ...(view === "orders" ? [{ key: "returns", label: "Devoluciones", options: [{ value: "true", label: "Con devoluciones" }] }] : []),
];

export interface ISaleFilters {
  search?: string;
  view?: SaleView;
  status?: SaleStatus;
  delivery?: "partial" | "delivered";
  pending?: boolean;
  overdue?: boolean;
  expired?: boolean;
  backorder?: boolean;
  returns?: boolean;
  salespersonId?: string;
  attendedById?: string;
  shippingMethodId?: string;
  branchId?: string;
  clientId?: string;
  folio?: string[];
  client?: string[];
  reference?: string[];
  product?: string[];
}

const STATUSES: SaleStatus[] = ["draft", "sent", "confirmed", "partial_invoiced", "invoiced", "cancelled"];
const isId = (value: string | undefined) => !!value && /^[a-f\d]{24}$/i.test(value);

/** Filtros de la URL. Con "Canceladas" se quita la vista (las canceladas pueden venir de cualquiera de las dos). */
export function parseSaleFilters(
  params: RawSearchParams | URLSearchParams,
  view: SaleView,
  currentBranchId: string | null = null,
  // "Mis ventas": el usuario de la sesión
  currentUserId: string | null = null,
): ISaleFilters {
  const one = (key: string) => allValues(params, key)[0];
  const list = (key: string) => {
    const values = allValues(params, key).filter(Boolean).slice(0, 10);
    return values.length ? values : undefined;
  };
  const status = one("status");
  const delivery = one("delivery");
  const branchParam = one("branchId");
  const branchId = branchParam === "all" ? undefined : branchParam || currentBranchId || undefined;
  const salesperson = one("salesperson");
  const salespersonId = salesperson === "me" ? (currentUserId ?? undefined) : salesperson;
  const attended = one("attended");
  const attendedById = attended === "me" ? (currentUserId ?? undefined) : attended;
  const validStatus = STATUSES.includes(status as SaleStatus) ? (status as SaleStatus) : undefined;
  const shipping = one("shipping");
  return {
    search: one("search")?.slice(0, 100),
    view: validStatus === "cancelled" ? undefined : view,
    status: validStatus,
    delivery: delivery === "partial" || delivery === "delivered" ? (delivery as SaleDeliveryStatus & ("partial" | "delivered")) : undefined,
    pending: delivery === "pending" || undefined,
    overdue: delivery === "overdue" || undefined,
    backorder: delivery === "backorder" || undefined,
    expired: status === "expired" || undefined,
    returns: one("returns") === "true" || undefined,
    salespersonId: isId(salespersonId) ? salespersonId : undefined,
    attendedById: isId(attendedById) ? attendedById : undefined,
    shippingMethodId: shipping ? shipping.slice(0, 60) : undefined,
    branchId: isId(branchId) ? branchId : undefined,
    clientId: isId(one("clientId")) ? one("clientId") : undefined,
    folio: list("folio"),
    client: list("client"),
    reference: list("reference"),
    product: list("product"),
  };
}

export const saleFiltersQuery = (filters: ISaleFilters) => ({ ...filters }) as Record<string, string | boolean | string[] | undefined>;
