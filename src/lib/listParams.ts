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

// Parámetros del registro abierto (no de la lista): no viajan al regresar a la lista ni al pasar a otro registro
const RECORD_KEYS = new Set(["id", "view_type", "branch_id"]);

/** Todos los valores de un parámetro (repetido o no), sin vacíos. */
export function allValues(params: RawSearchParams | URLSearchParams, key: string): string[] {
  const raw = params instanceof URLSearchParams ? params.getAll(key) : params[key];
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.map((value) => value.trim()).filter(Boolean);
}

/**
 * URL de la lista o de un registro conservando los filtros de la lista: búsqueda, campos del buscador
 * (pueden venir repetidos: ?brand=a&brand=b), filtros, orden, página y vista; todos menos los del registro.
 * Así un campo nuevo de cualquier módulo viaja solo a la ficha y de regreso.
 *   listHref("/app/products/products", params)              -> la lista con sus filtros
 *   listHref("/app/products/products", params, { id: "x" }) -> la ficha de x con los mismos filtros
 */
export function listHref(path: string, params: RawSearchParams | URLSearchParams, changes: Record<string, string | null> = {}) {
  const query = new URLSearchParams();
  const keys = params instanceof URLSearchParams ? [...new Set(params.keys())] : Object.keys(params);
  for (const key of keys) {
    if (!RECORD_KEYS.has(key)) allValues(params, key).forEach((value) => query.append(key, value));
  }
  for (const [key, value] of Object.entries(changes)) {
    if (value) query.set(key, value);
    else query.delete(key);
  }
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/**
 * ?order=columna:asc|desc de cualquier lista (lo escribe SortableHeader). Aquí solo se revisa la forma;
 * qué columnas se pueden ordenar lo decide el back de cada módulo (responde 400 con una que no existe).
 */
export function parseListOrder(params: RawSearchParams | URLSearchParams): string | undefined {
  const order = allValues(params, "order")[0];
  return order && /^[A-Za-z][\w.]*:(asc|desc)$/.test(order) ? order : undefined;
}
