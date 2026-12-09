import type { ReactNode } from "react";

/**
 * Pantalla de lista a partir de tablet (md): el título, el buscador y los filtros quedan fijos arriba, la paginación
 * fija abajo, y solo el cuerpo (<ListBody>) hace scroll, en las dos direcciones. En móvil la página hace scroll
 * normal. Necesita que el contenedor de la página sea flex en columna (TenantShell).
 *
 *   <ListLayout>
 *     <PageTitle /> <ListToolbar />            fijos
 *     <ListBody>tarjetas o tabla</ListBody>    con scroll
 *     <Pagination />                           fija
 *   </ListLayout>
 *
 * En las tablas, el <thead> lleva STICKY_HEAD para que los encabezados no se vayan con el scroll; su contenedor no
 * debe tener overflow propio en md (si no, el encabezado se pega a ese contenedor y no al cuerpo).
 */
export default function ListLayout({ children }: { children: ReactNode }) {
  return <div className="flex flex-col md:min-h-0 md:flex-1">{children}</div>;
}

export function ListBody({ children }: { children: ReactNode }) {
  // pb/px: espacio para la sombra de las tarjetas, que el overflow recortaría
  return <div className="md:-mx-1 md:min-h-0 md:flex-1 md:overflow-auto md:px-1 md:pb-1">{children}</div>;
}

/** Encabezado de tabla pegado arriba del cuerpo con scroll (en md). */
export const STICKY_HEAD = "md:bg-base-100 md:sticky md:top-0 md:z-10";

/** Contenedor de una tabla dentro de ListBody: scroll horizontal propio solo en móvil. */
export const TABLE_WRAPPER = "overflow-x-auto md:overflow-visible";
