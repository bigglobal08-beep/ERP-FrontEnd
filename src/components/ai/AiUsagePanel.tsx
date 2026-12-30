"use client";

import { useState, type ReactNode } from "react";
import { fetchAiUsage } from "@/app/actions/ai-actions";
import StateMessage from "@/components/ui/StateMessage";
import { withLoading } from "@/components/ui/modal/modal";
import useActionError from "@/hooks/useActionError";
import type { IAiUsage, IAiUsageRow } from "@/lib/ai/interface";
import { PROVIDER_LABELS, usd } from "@/lib/ai/rules";

const count = new Intl.NumberFormat("es-MX");
const monthName = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric", timeZone: "UTC" });
const dayName = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const MONTHS = 24;

/** Este mes y los anteriores, del más reciente al más viejo. */
function monthOptions(current: string) {
  const [year, month] = current.split("-").map(Number);
  return Array.from({ length: MONTHS }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - index, 1));
    return { value: date.toISOString().slice(0, 7), label: monthName.format(date) };
  });
}

function UsageTable({ title, first, rows, extra }: {
  title: string;
  first: string;
  rows: (IAiUsageRow & { key: string; name: ReactNode; extra?: string })[];
  /** Encabezado de una columna más. */
  extra?: string;
}) {
  return (
    <section>
      <h2 className="mb-1 text-base font-semibold">{title}</h2>
      <div className="border-base-300 rounded-box overflow-x-auto border">
        <table className="table-sm table">
          <thead>
            <tr>
              <th>{first}</th>
              <th className="text-right">Costo en USD</th>
              {extra && <th className="text-right">{extra}</th>}
              <th className="text-right">Llamadas a la IA</th>
              <th className="text-right">Tokens de entrada</th>
              <th className="text-right">Tokens de salida</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {rows.map((row) => (
              <tr key={row.key}>
                <td>{row.name}</td>
                <td className="text-right">{usd(row.costUsd)}</td>
                {extra && <td className="text-right">{row.extra}</td>}
                <td className="text-right">{count.format(row.calls)}</td>
                <td className="text-right">{count.format(row.inputTokens)}</td>
                <td className="text-right">{count.format(row.outputTokens)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** Cuánto se gastó y quién, nunca de qué se habló. initial: el mes actual de la empresa. */
export default function AiUsagePanel({ initial }: { initial: IAiUsage }) {
  const [usage, setUsage] = useState(initial);
  const showError = useActionError();
  const { totals, companyLimitUsd: limit } = usage;
  const percent = limit ? Math.min((totals.costUsd / limit) * 100, 100) : 0;

  const changeMonth = async (month: string) => {
    const res = await withLoading(fetchAiUsage(month), "Cargando el consumo…");
    if (!res.success || !res.data) return showError(res);
    setUsage(res.data);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-6">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Mes</span>
          <select className="select select-sm w-52" value={usage.month} onChange={(event) => changeMonth(event.target.value)}>
            {monthOptions(initial.month).map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="min-w-60 flex-1">
          <p className="text-sm">
            <strong className="text-lg tabular-nums">{usd(totals.costUsd)}</strong>{" "}
            {limit === null ? "USD" : `de ${usd(limit)} USD, el tope actual de la empresa`}
          </p>
          {limit !== null && (
            <progress
              className={`progress h-2 w-full max-w-md ${percent >= 100 ? "progress-error" : percent >= 80 ? "progress-warning" : "progress-primary"}`}
              value={totals.costUsd >= limit ? 100 : percent}
              max={100}
              aria-label="Consumo del mes contra el tope de la empresa"
            />
          )}
        </div>
      </div>
      <p className="text-base-content/70 text-sm">
        Aquí no se ven las conversaciones. Es un estimado del ERP. El cobro real es el de tu proveedor.
      </p>
      {totals.calls === 0 ? (
        <StateMessage message="No hubo consumo de IA en este mes." />
      ) : (
        <>
          <UsageTable
            title="Por usuario"
            first="Usuario"
            extra="Tope propio"
            rows={usage.users.map((row) => ({ ...row, key: row.userId, extra: row.limitUsd === null ? "Sin tope" : usd(row.limitUsd) }))}
          />
          <UsageTable title="Por día" first="Día" rows={usage.days.map((row) => ({ ...row, key: row.day, name: dayName.format(new Date(`${row.day}T00:00:00Z`)) }))} />
          <UsageTable
            title="Por modelo"
            first="Modelo"
            rows={usage.models.map((row) => ({
              ...row,
              key: `${row.provider}-${row.model}`,
              name: `${row.model} · ${PROVIDER_LABELS[row.provider] ?? row.provider}`,
            }))}
          />
        </>
      )}
    </div>
  );
}
