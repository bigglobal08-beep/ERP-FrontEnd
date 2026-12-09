import HistoryTable, { historyDate } from "@/components/ui/history/HistoryTable";
import type { ISupplierBankChange } from "@/lib/suppliers/interface";

const ACTION_LABELS: Record<ISupplierBankChange["action"], { label: string; badge: string }> = {
  added: { label: "Alta", badge: "badge-success" },
  changed: { label: "Cambio", badge: "badge-warning" },
  removed: { label: "Baja", badge: "badge-error" },
};

/** Historial de cuentas bancarias del proveedor (solo lectura; los números vienen enmascarados del back). */
export default function BankHistory({ history }: { history: ISupplierBankChange[] }) {
  return (
    <HistoryTable<ISupplierBankChange>
      title="Historial de cuentas bancarias"
      rows={history}
      emptyText="Sin cambios de cuentas registrados."
      columns={[
        { key: "date", label: "Fecha", className: "whitespace-nowrap", render: (entry) => historyDate(entry.date) },
        {
          key: "action",
          label: "Movimiento",
          render: (entry) => <span className={`badge badge-soft badge-sm ${ACTION_LABELS[entry.action].badge}`}>{ACTION_LABELS[entry.action].label}</span>,
        },
        { key: "before", label: "Antes", className: "min-w-56 whitespace-normal", render: (entry) => entry.before ?? "-" },
        { key: "after", label: "Después", className: "min-w-56 whitespace-normal", render: (entry) => entry.after ?? "-" },
        { key: "user", label: "Usuario", className: "whitespace-nowrap", render: (entry) => entry.userName || "-" },
        { key: "reason", label: "Motivo", className: "min-w-48 whitespace-normal", render: (entry) => entry.reason },
      ]}
    />
  );
}
