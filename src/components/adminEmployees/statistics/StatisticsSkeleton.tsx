export const TILES_GRID = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7";

/** Mismo acomodo que el panel: tarjetas y gráficas. */
export default function StatisticsSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="skeleton h-4 w-56" />
      <div className={TILES_GRID}>
        {[1, 2, 3, 4, 5, 6, 7].map((tile) => (
          <div key={tile} className="skeleton h-20" />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="skeleton h-80" />
        <div className="skeleton h-80" />
      </div>
      <div className="skeleton h-80" />
    </div>
  );
}
