/** Existencia disponible del producto: en la sucursal actual y en toda la empresa (cero en rojo). */
export default function ProductStock({ stock, uom, compact = false }: { stock?: { branch: number | null; global: number } | null; uom?: string | null; compact?: boolean }) {
  if (!stock) return null;
  const amount = (value: number) => (
    <span className={`tabular-nums ${value <= 0 ? "text-error font-semibold" : ""}`}>
      {new Intl.NumberFormat("es-MX", { maximumFractionDigits: 4 }).format(value)}
      {uom ? ` ${uom}` : ""}
    </span>
  );
  return (
    <p className={compact ? "text-base-content/70 text-xs" : "text-sm"}>
      {stock.branch !== null && <>Sucursal: {amount(stock.branch)} · </>}
      Global: {amount(stock.global)}
    </p>
  );
}
