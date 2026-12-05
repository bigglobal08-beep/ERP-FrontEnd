export type RawSearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

// Normaliza los searchParams de las listas (el backend acepta limit hasta 100)
export function parseListParams(params: RawSearchParams) {
  const page = Math.max(Number(first(params.page)) || 1, 1);
  const limit = Math.min(Math.max(Number(first(params.limit)) || 20, 1), 100);
  const search = (first(params.search) ?? "").trim().slice(0, 100);
  const rawActive = first(params.active);
  const active = rawActive === "true" ? true : rawActive === "false" ? false : undefined;
  const rawId = first(params.id);
  const id = rawId && rawId !== "null" ? rawId : null;
  const view = first(params.view) === "table" ? "table" : "cards";
  return { page, limit, search, active, id, view } as const;
}

// Filtros de la lista que viajan a la ficha y de regreso (el paginador ‹ › y el breadcrumb los respetan)
const LIST_KEYS = ["search", "active", "page", "limit", "view"];

/**
 * URL de la lista o de un registro conservando los filtros de la lista.
 *   listHref("/app/products/products", params)              -> la lista con sus filtros
 *   listHref("/app/products/products", params, { id: "x" }) -> la ficha de x con los mismos filtros
 */
export function listHref(path: string, params: RawSearchParams | URLSearchParams, changes: Record<string, string | null> = {}) {
  const query = new URLSearchParams();
  const get = (key: string) => (params instanceof URLSearchParams ? params.get(key) : first(params[key]));
  for (const key of LIST_KEYS) {
    const value = get(key);
    if (value) query.set(key, value);
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}
