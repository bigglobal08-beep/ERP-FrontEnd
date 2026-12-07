import { ChevronLeft, ChevronRight } from "lucide-react";
import { PendingLink as Link } from "./PendingNavigation";

/**
 * Paginador de la ficha de un registro ("3 / 25 ‹ ›"), como en Odoo: avanza y retrocede entre los registros
 * de la lista con sus mismos filtros, sin regresar a la lista. null en un extremo deshabilita esa flecha.
 * Si hay cambios sin guardar, FormLayout pregunta antes de salir. Mientras llega el otro registro, el
 * formulario muestra su skeleton (PendingSwap dentro de un PendingNavigationRoot).
 */
export default function RecordPager({
  position,
  total,
  previousHref,
  nextHref,
}: {
  position: number;
  total: number;
  previousHref: string | null;
  nextHref: string | null;
}) {
  if (total <= 1) return null;
  const arrow = (href: string | null, label: string, icon: React.ReactNode) =>
    href ? (
      <Link href={href} aria-label={label} title={label} className="btn btn-ghost btn-sm btn-square join-item">
        {icon}
      </Link>
    ) : (
      <span aria-disabled="true" className="btn btn-ghost btn-sm btn-square btn-disabled join-item">
        {icon}
      </span>
    );

  return (
    <nav aria-label="Navegar entre registros" className="flex items-center gap-1">
      <span className="text-base-content/60 text-sm tabular-nums">
        {position} / {total}
      </span>
      <div className="join">
        {arrow(previousHref, "Registro anterior", <ChevronLeft className="size-4" />)}
        {arrow(nextHref, "Registro siguiente", <ChevronRight className="size-4" />)}
      </div>
    </nav>
  );
}
