import HistoryTable, { historyDate } from "./HistoryTable";

/** Cambio de días o límite de crédito (clientes y proveedores); lo escribe el back con su motivo. */
export interface ICreditChange {
  id: string;
  date: string;
  userId: string | null;
  userName: string;
  daysFrom: number;
  daysTo: number;
  limitFrom: number | null;
  limitTo: number | null;
  reason: string;
}

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const limitText = (value: number | null, days: number) => (!days ? "Contado" : value == null ? "Sin límite" : money.format(value));
const daysText = (days: number) => (days ? `${days} días` : "Contado");

/** Diferencia del límite (+ aumento, − baja). De contado a un límite cuenta como aumento desde 0. */
function limitDelta(entry: ICreditChange): { text: string; up: boolean } | null {
  const from = entry.daysFrom ? entry.limitFrom : 0;
  const to = entry.daysTo ? entry.limitTo : 0;
  if (from == null || to == null || from === to) return null;
  const delta = to - from;
  return { text: `${delta > 0 ? "+" : "−"}${money.format(Math.abs(delta))}`, up: delta > 0 };
}

/** Historial de crédito (solo lectura), el más reciente primero. */
export default function CreditHistory({ history }: { history: ICreditChange[] }) {
  return (
    <HistoryTable<ICreditChange>
      title="Historial de crédito"
      rows={history}
      emptyText="Sin cambios de crédito registrados."
      columns={[
        { key: "date", label: "Fecha", className: "whitespace-nowrap", render: (entry) => historyDate(entry.date) },
        {
          key: "days",
          label: "Días",
          className: "whitespace-nowrap",
          render: (entry) => (entry.daysFrom === entry.daysTo ? daysText(entry.daysTo) : `${daysText(entry.daysFrom)} → ${daysText(entry.daysTo)}`),
        },
        {
          key: "limit",
          label: "Límite",
          className: "whitespace-nowrap",
          render: (entry) =>
            entry.limitFrom === entry.limitTo && entry.daysFrom > 0 === entry.daysTo > 0
              ? limitText(entry.limitTo, entry.daysTo)
              : `${limitText(entry.limitFrom, entry.daysFrom)} → ${limitText(entry.limitTo, entry.daysTo)}`,
        },
        {
          key: "delta",
          label: "Diferencia",
          className: "text-right whitespace-nowrap",
          render: (entry) => {
            const delta = limitDelta(entry);
            return delta ? <span className={delta.up ? "text-success" : "text-error"}>{delta.text}</span> : "-";
          },
        },
        { key: "user", label: "Usuario", className: "whitespace-nowrap", render: (entry) => entry.userName || "-" },
        { key: "reason", label: "Motivo", className: "min-w-48 whitespace-normal", render: (entry) => entry.reason },
      ]}
    />
  );
}
