// Filtros de la lista de clientes: búsqueda en tiempo real (?search=; en qué campos busca lo decide el back) y el
// menú Filtros. Van en la URL, así la ficha, el paginador ‹ › y la exportación los respetan.
import { allValues, type RawSearchParams } from "@/lib/listParams";
import type { FilterGroup } from "@/lib/listSearch";

export const CLIENT_FILTER_GROUPS: FilterGroup[] = [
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
];

export interface IClientFilters {
  search?: string;
  active?: boolean;
  credit?: "cash" | "credit";
  salespersonId?: string;
  activity?: string[];
  tag?: string[];
  priceList?: string[];
  ids?: string[];
}

/** Lee de la URL los filtros de la lista de clientes, listos para el API. */
export function parseClientFilters(params: RawSearchParams | URLSearchParams): IClientFilters {
  const one = (key: string) => allValues(params, key)[0];
  const list = (key: string) => {
    const values = allValues(params, key).filter(Boolean).slice(0, 10);
    return values.length ? values : undefined;
  };
  const active = one("active");
  const credit = one("credit");
  const salespersonId = one("salespersonId");
  return {
    search: one("search")?.slice(0, 100),
    active: active === "true" ? true : active === "false" ? false : undefined,
    credit: credit === "cash" || credit === "credit" ? credit : undefined,
    salespersonId: salespersonId && /^[a-f\d]{24}$/i.test(salespersonId) ? salespersonId : undefined,
    activity: list("activity"),
    tag: list("tag"),
    priceList: list("priceList"),
  };
}

/** Los filtros como query del API (las listas van como parámetro repetido). */
export const clientFiltersQuery = (filters: IClientFilters) => ({ ...filters }) as Record<string, string | boolean | string[] | undefined>;
