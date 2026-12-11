import type { RawSearchParams } from "@/lib/listParams";
import { INCIDENCE_STATUS, type IncidenceStatus, type PermitMode } from "./permits";

// Filtros de las listas de permisos leídos de la URL (portal y vista de RH). Valores inválidos se ignoran
const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (value: string | undefined) => (value && DATE.test(value) ? value : undefined);

export function parsePermitFilters(params: RawSearchParams) {
  const mode = first(params.mode);
  const status = first(params.status);
  return {
    from: date(first(params.from)),
    to: date(first(params.to)),
    typeId: first(params.typeId) || undefined,
    mode: mode === "days" || mode === "hours" ? (mode as PermitMode) : undefined,
    status: status && status in INCIDENCE_STATUS ? (status as IncidenceStatus) : undefined,
    employeeId: first(params.employeeId) || undefined,
    departmentId: first(params.departmentId) || undefined,
    // Permiso que se abre al cargar (desde la campana)
    open: first(params.open) || undefined,
  };
}
