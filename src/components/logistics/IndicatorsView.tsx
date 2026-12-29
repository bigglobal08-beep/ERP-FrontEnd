"use client";

import { usePathname, useSearchParams } from "next/navigation";
import Chart from "@/components/ui/charts/Chart";
import { usePendingNavigation } from "@/components/ui/navigation/PendingNavigation";
import { formatDay } from "@/lib/fleet/trips";
import { VISIT_TYPE_LABELS, type ILogisticsIndicators } from "@/lib/logistics/interface";

const percent = (value: number | null) => (value === null ? "-" : `${value} %`);
const duration = (minutes: number | null) => (minutes === null ? "-" : minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`);

/** Indicadores del periodo: cuántas se hicieron, si fueron a tiempo, por qué no se hicieron y por chofer. */
export default function IndicatorsView({ data }: { data: ILogisticsIndicators }) {
  const { navigate } = usePendingNavigation();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const setDay = (key: "from" | "to", value: string) => {
    if (!value) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set("from", key === "from" ? value : data.from);
    params.set("to", key === "to" ? value : data.to);
    navigate(`${pathname}?${params.toString()}`);
  };
  const tiles = [
    { label: "Realizadas", value: String(data.done) },
    { label: "A tiempo", value: percent(data.onTimeRate), hint: "En la fecha comprometida o, si no tiene, en la programada" },
    { label: "Al primer intento", value: percent(data.firstAttemptRate) },
    { label: "Intentos fallidos", value: String(data.failed) },
    { label: "Con reprogramación", value: String(data.rescheduled) },
    { label: "Tiempo promedio en ruta", value: duration(data.routeMinutes) },
  ];
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label className="flex flex-col gap-1">
          Del
          <input type="date" className="input input-sm" value={data.from} max={data.to} onChange={(event) => setDay("from", event.target.value)} />
        </label>
        <label className="flex flex-col gap-1">
          Al
          <input type="date" className="input input-sm" value={data.to} min={data.from} onChange={(event) => setDay("to", event.target.value)} />
        </label>
      </div>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {tiles.map((tile) => (
          <div key={tile.label} className="card card-border bg-base-100 p-3">
            <dt className="text-base-content/70 text-xs">{tile.label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{tile.value}</dd>
            {tile.hint && <dd className="text-base-content/60 text-xs">{tile.hint}</dd>}
          </div>
        ))}
      </dl>
      <section>
        <h2 className="mb-2 font-semibold">Por día</h2>
        <Chart
          type="bar"
          title="Visitas por día"
          categoryLabel="Día"
          categories={data.days.map(({ date }) => ({ key: date, label: `${Number(date.slice(8))}/${Number(date.slice(5, 7))}`, title: formatDay(date) }))}
          series={[
            { key: "done", label: "Realizadas", color: "var(--chart-1)", values: data.days.map((item) => item.done) },
            { key: "failed", label: "Intentos fallidos", color: "var(--chart-2)", values: data.days.map((item) => item.failed) },
          ]}
          emptyMessage="Sin visitas en este periodo."
        />
      </section>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-x-auto">
          <h2 className="mb-2 font-semibold">Por chofer</h2>
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Chofer</th>
                <th className="text-right">Realizadas</th>
                <th className="text-right">A tiempo</th>
                <th className="text-right">Fallidos</th>
              </tr>
            </thead>
            <tbody>
              {data.drivers.map((driver) => (
                <tr key={driver.name}>
                  <td>{driver.name}</td>
                  <td className="text-right tabular-nums">{driver.done}</td>
                  <td className="text-right tabular-nums">{percent(driver.onTimeRate)}</td>
                  <td className="text-right tabular-nums">{driver.failed || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {!data.drivers.length && <p className="text-base-content/60 py-3 text-sm">Sin visitas en este periodo.</p>}
        </section>
        <section className="flex flex-col gap-6">
          <CountTable title="Por qué no se realizaron" rows={data.reasons} empty="Ningún intento fallido." />
          <CountTable title="Por tipo" rows={data.types.map((item) => ({ name: VISIT_TYPE_LABELS[item.name] ?? item.name, total: item.total }))} empty="Sin visitas en este periodo." />
        </section>
      </div>
    </div>
  );
}

function CountTable({ title, rows, empty }: { title: string; rows: { name: string; total: number }[]; empty: string }) {
  return (
    <div>
      <h2 className="mb-2 font-semibold">{title}</h2>
      {rows.length ? (
        <table className="table table-sm">
          <tbody>
            {rows.map((row) => (
              <tr key={row.name}>
                <td className="break-words">{row.name}</td>
                <td className="w-20 text-right tabular-nums">{row.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="text-base-content/60 text-sm">{empty}</p>
      )}
    </div>
  );
}
