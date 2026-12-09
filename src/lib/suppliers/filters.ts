// Filtros de la lista de proveedores: búsqueda en tiempo real y el menú Filtros. Van en la URL, así la ficha, el
// paginador ‹ › y la exportación los respetan.
import { allValues, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";

export const SUPPLIER_FILTER_GROUPS: FilterGroup[] = [
  {
    key: "active",
    label: "Estatus",
    options: [
      { value: "true", label: "Activos" },
      { value: "false", label: "Archivados" },
    ],
  },
  {
    key: "credit",
    label: "Condiciones",
    options: [
      { value: "cash", label: "Contado" },
      { value: "credit", label: "Crédito" },
    ],
  },
  {
    key: "origin",
    label: "Origen",
    options: [
      { value: "national", label: "Nacionales" },
      { value: "foreign", label: "Extranjeros" },
    ],
  },
  {
    key: "currency",
    label: "Moneda",
    options: [
      { value: "MXN", label: "MXN" },
      { value: "USD", label: "USD" },
    ],
  },
];

export interface ISupplierFilters {
  search?: string;
  active?: boolean;
  credit?: "cash" | "credit";
  origin?: "national" | "foreign";
  currency?: "MXN" | "USD";
  buyerId?: string;
  activity?: string[];
  tag?: string[];
  ids?: string[];
}

export function parseSupplierFilters(params: RawSearchParams | URLSearchParams): ISupplierFilters {
  const one = (key: string) => allValues(params, key)[0];
  const list = (key: string) => {
    const values = allValues(params, key).filter(Boolean).slice(0, 10);
    return values.length ? values : undefined;
  };
  const active = one("active");
  const credit = one("credit");
  const origin = one("origin");
  const currency = one("currency");
  const buyerId = one("buyerId");
  return {
    search: one("search")?.slice(0, 100),
    active: active === "true" ? true : active === "false" ? false : undefined,
    credit: credit === "cash" || credit === "credit" ? credit : undefined,
    origin: origin === "national" || origin === "foreign" ? origin : undefined,
    currency: currency === "MXN" || currency === "USD" ? currency : undefined,
    buyerId: buyerId && /^[a-f\d]{24}$/i.test(buyerId) ? buyerId : undefined,
    activity: list("activity"),
    tag: list("tag"),
  };
}

export const supplierFiltersQuery = (filters: ISupplierFilters) => ({ ...filters }) as Record<string, string | boolean | string[] | undefined>;
