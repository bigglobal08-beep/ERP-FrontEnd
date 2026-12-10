// Filtros de la lista de productos: búsqueda en tiempo real (?search=; en qué campos busca lo decide el back)
// y el menú Filtros. Van en la URL, así la ficha, el paginador ‹ › y la exportación los respetan.
import { allValues, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";

export const PRODUCT_FILTER_GROUPS: FilterGroup[] = [
  {
    key: "active",
    label: "Estatus",
    options: [
      { value: "true", label: "Activos" },
      { value: "false", label: "Archivados" },
    ],
  },
  {
    key: "type",
    label: "Tipo",
    options: [
      { value: "good", label: "Bienes" },
      { value: "service", label: "Servicios" },
    ],
  },
  {
    key: "tracking",
    label: "Trazabilidad",
    options: [
      { value: "none", label: "Sin control" },
      { value: "lot", label: "Por lote" },
      { value: "serial", label: "Por serie" },
    ],
  },
];

export interface IProductFilters {
  search?: string;
  active?: boolean;
  type?: "good" | "service";
  tracking?: "none" | "lot" | "serial";
  name?: string[];
  sku?: string[];
  barcode?: string[];
  category?: string[];
  brand?: string[];
  family?: string[];
  tag?: string[];
  ids?: string[];
}

/** Lee de la URL los filtros de la lista de productos, listos para el API. */
export function parseProductFilters(params: RawSearchParams | URLSearchParams): IProductFilters {
  const one = (key: string) => allValues(params, key)[0];
  const active = one("active");
  const type = one("type");
  const tracking = one("tracking");
  const filters: IProductFilters = {
    search: one("search")?.slice(0, 100),
    active: active === "true" ? true : active === "false" ? false : undefined,
    type: type === "good" || type === "service" ? type : undefined,
    tracking: tracking === "none" || tracking === "lot" || tracking === "serial" ? tracking : undefined,
  };
  return filters;
}

/** Los filtros como query del API (las listas van como parámetro repetido). */
export const productFiltersQuery = (filters: IProductFilters) => ({ ...filters }) as Record<string, string | boolean | string[] | undefined>;
