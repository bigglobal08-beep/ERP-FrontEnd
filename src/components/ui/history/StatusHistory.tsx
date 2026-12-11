import HistoryTable, { historyDate } from "./HistoryTable";

export type StatusHistoryItem = { status: string; at: string; byName: string | null; note: string | null };

/** Bitácora de estados de un documento (quién lo pasó a cada estado, cuándo y por qué); el más reciente primero. */
export default function StatusHistory({ items, labels }: { items: StatusHistoryItem[]; labels: Record<string, string> }) {
  const rows = [...items].reverse().map((item, i) => ({ ...item, id: `${item.at}-${i}` }));
  return (
    <HistoryTable
      title="Historial de estados"
      rows={rows}
      emptyText="Sin historial (documento anterior a la bitácora)."
      columns={[
        { key: "at", label: "Fecha", className: "whitespace-nowrap", render: (row) => historyDate(row.at) },
        { key: "status", label: "Estado", render: (row) => labels[row.status] ?? row.status },
        { key: "by", label: "Usuario", render: (row) => row.byName ?? "-" },
        { key: "note", label: "Nota", render: (row) => row.note ?? "" },
      ]}
    />
  );
}
