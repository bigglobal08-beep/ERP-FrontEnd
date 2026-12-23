/** Número de pendientes de una pestaña; en cero o sin contar no se muestra. */
export default function CountBadge({ value, active = false }: { value: number | undefined; active?: boolean }) {
  if (!value) return null;
  return (
    <span className={`badge badge-sm ml-2 tabular-nums ${active ? "badge-primary" : "badge-soft"}`} aria-label={`${value} pendientes`}>
      {value > 999 ? "999+" : value}
    </span>
  );
}
