// Tipos del buscador de las listas. Cada módulo define los suyos.

/** Filtro fijo del menú Filtros: una opción por grupo (ej. Estatus: Activos / Archivados). */
/**
 * Grupo de filtros de una lista. defaultValue: el valor que aplica cuando la URL no trae el filtro (ej. la sucursal
 * actual); quitarlo deja el parámetro en "all" (debe venir como opción, ej. "Todas mis sucursales").
 */
export type FilterGroup = { key: string; label: string; options: { value: string; label: string }[]; defaultValue?: string };
