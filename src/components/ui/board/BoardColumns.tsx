import type { ReactNode } from "react";
import CountBadge from "@/components/ui/CountBadge";

export interface BoardColumn {
  key: string;
  title: string;
  /** Cuántas hay en total; puede haber más que las tarjetas que se muestran. */
  total: number;
  cards: ReactNode[];
  empty: string;
  /** Pie de la columna, ej. la liga a la lista completa. */
  footer?: ReactNode;
}

/**
 * Tablero por columnas para cualquier módulo. En pantalla grande las columnas se reparten el ancho y cada una hace
 * scroll; en el celular van una junto a otra y se deslizan.
 */
export default function BoardColumns({ columns }: { columns: BoardColumn[] }) {
  return (
    <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
      {columns.map((column) => (
        <section key={column.key} aria-label={column.title} className="bg-base-200 border-base-300 rounded-box border flex w-[85vw] max-w-sm min-w-64 shrink-0 snap-start flex-col p-2 md:w-auto md:max-w-none md:flex-1 md:shrink">
          <h2 className="mb-2 flex items-center px-1 text-sm font-semibold">
            {column.title}
            <CountBadge value={column.total} />
          </h2>
          <div className="flex flex-col gap-2 md:max-h-[calc(100dvh-20rem)] md:min-h-40 md:overflow-y-auto">
            {column.cards.length ? column.cards : <p className="text-base-content/60 px-1 py-4 text-center text-sm">{column.empty}</p>}
            {column.footer}
          </div>
        </section>
      ))}
    </div>
  );
}
