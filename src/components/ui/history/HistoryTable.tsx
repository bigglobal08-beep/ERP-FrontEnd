import type { ReactNode } from "react";

export type HistoryColumn<T> = {
  key: string;
  label: string;
  className?: string;
  render: (row: T) => ReactNode;
};

/**
 * Tabla de solo lectura para historiales que escribe el back (crédito, cuentas bancarias...): el más reciente primero,
 * con un texto cuando no hay registros. Cada módulo declara sus columnas.
 */
export default function HistoryTable<T extends { id: string }>({
  title,
  rows,
  columns,
  emptyText = "Sin cambios registrados.",
}: {
  title: string;
  rows: T[];
  columns: HistoryColumn<T>[];
  emptyText?: string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="fieldset-legend">{title}</div>
      {!rows.length ? (
        <p className="text-base-content/60 border-base-300 rounded-box border border-dashed py-4 text-center text-sm">{emptyText}</p>
      ) : (
        <div className="border-base-300 rounded-box overflow-x-auto border">
          <table className="table table-sm">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th key={column.key} className={column.className}>
                    {column.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  {columns.map((column) => (
                    <td key={column.key} className={column.className}>
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Fecha y hora de un registro del historial (hora de la empresa). */
export const historyDate = (value: string) =>
  new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City" }).format(new Date(value));
