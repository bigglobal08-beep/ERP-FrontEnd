// Skeletons de listas y formularios: mismo tamaño aproximado que el contenido real, para que la pantalla
// no brinque al llegar los datos.

const range = (count: number) => Array.from({ length: count }, (_, index) => index);

/** Tabla: encabezado y filas con celdas de distinto ancho. */
export function TableSkeleton({ rows = 10, columns = 8, checkbox = false }: { rows?: number; columns?: number; checkbox?: boolean }) {
  const widths = ["w-40", "w-16", "w-20", "w-14", "w-16", "w-20", "w-24", "w-28"];
  return (
    <div className="overflow-x-auto">
      <table className="table table-sm">
        <thead>
          <tr>
            {checkbox && <th className="w-8"><div className="skeleton size-4" /></th>}
            {range(columns).map((column) => (
              <th key={column}>
                <div className="skeleton h-3 w-16" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {range(rows).map((row) => (
            <tr key={row}>
              {checkbox && <td><div className="skeleton size-4" /></td>}
              {range(columns).map((column) => (
                <td key={column}>
                  <div className={`skeleton h-4 ${widths[(column + row) % widths.length]}`} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Tarjetas: imagen cuadrada y líneas de texto. gridClassName = las mismas columnas que la lista real. */
export function CardsSkeleton({ count = 12, gridClassName }: { count?: number; gridClassName: string }) {
  return (
    <div className={gridClassName}>
      {range(count).map((card) => (
        <div key={card} className="card card-border bg-base-100 overflow-hidden">
          <div className="skeleton aspect-square rounded-none" />
          <div className="card-body gap-2 p-3">
            <div className="skeleton h-3 w-12" />
            <div className="skeleton h-4 w-full" />
            <div className="skeleton h-3 w-3/4" />
            <div className="skeleton mt-1 h-4 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Formulario: botones, imagen, campos en dos columnas y pestañas. */
export function FormSkeleton({ fields = 6, tabs = 4 }: { fields?: number; tabs?: number }) {
  return (
    <div className="card card-border bg-base-100">
      <div className="card-body gap-6">
        <div className="flex gap-2">
          <div className="skeleton h-8 w-20" />
          <div className="skeleton h-8 w-24" />
        </div>
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="skeleton size-40 shrink-0" />
          <div className="grid flex-1 gap-4 sm:grid-cols-2">
            {range(fields).map((field) => (
              <div key={field} className="flex flex-col gap-2">
                <div className="skeleton h-3 w-24" />
                <div className="skeleton h-9 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          {range(tabs).map((tab) => (
            <div key={tab} className="skeleton h-8 w-24" />
          ))}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {range(4).map((field) => (
            <div key={field} className="flex flex-col gap-2">
              <div className="skeleton h-3 w-28" />
              <div className="skeleton h-9 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
