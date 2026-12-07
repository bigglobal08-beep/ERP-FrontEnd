// Tipos del buscador de las listas. Cada módulo define los suyos.

/** Filtro fijo del menú Filtros: una opción por grupo (ej. Estatus: Activos / Archivados). */
export type FilterGroup = { key: string; label: string; options: { value: string; label: string }[] };
