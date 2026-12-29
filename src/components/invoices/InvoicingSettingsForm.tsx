"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveInvoicingSettings } from "@/app/actions/invoices-actions";
import IconLabel from "@/components/ui/IconLabel";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { GLOBAL_PERIODICITY_LABELS, type GlobalPeriodicity, type IInvoicingSettings } from "@/lib/invoices/interface";

type Kind = "invoice" | "creditNote" | "payment";
const COLUMNS: { key: Kind; label: string }[] = [
  { key: "invoice", label: "Facturas" },
  { key: "creditNote", label: "Notas de crédito" },
  { key: "payment", label: "Pagos (complemento)" },
];

/**
 * Configuración de Facturación: series por sucursal para facturas, notas de crédito y pagos de cliente. Vacía = la de
 * fábrica (código de la sucursal, +NC, +CP). Cambiar una serie empieza su folio en 1; las anteriores conservan los suyos.
 */
export default function InvoicingSettingsForm({ settings, canEdit }: { settings: IInvoicingSettings; canEdit: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState(() =>
    settings.branchSeries.map((row) => ({ ...row, invoice: row.invoice ?? "", creditNote: row.creditNote ?? "", payment: row.payment ?? "" })),
  );
  const [globalEnabled, setGlobalEnabled] = useState(settings.globalInvoice.enabled);
  const [periodicity, setPeriodicity] = useState<GlobalPeriodicity>(settings.globalInvoice.periodicity);
  const [tolerance, setTolerance] = useState(String(settings.supplierTolerance ?? 1));
  const [authorization, setAuthorization] = useState(settings.supplierPaymentAuthorization ?? true);
  const [requireXml, setRequireXml] = useState(settings.supplierRequireXml ?? true);
  const [error, setError] = useState("");
  const set = (branchId: string, key: Kind, value: string) =>
    setRows((current) =>
      current.map((row) =>
        row.branchId === branchId
          ? {
              ...row,
              [key]: value
                .toUpperCase()
                .replace(/[^A-Z0-9]/g, "")
                .slice(0, 25),
            }
          : row,
      ),
    );

  const save = async () => {
    setError("");
    const res = await withLoading(
      saveInvoicingSettings({
        branchSeries: rows.map((row) => ({
          branchId: row.branchId,
          invoice: row.invoice || null,
          creditNote: row.creditNote || null,
          payment: row.payment || null,
        })),
        globalInvoice: { enabled: globalEnabled, periodicity },
        supplierTolerance: Math.max(Number(tolerance) || 0, 0),
        supplierPaymentAuthorization: authorization,
        supplierRequireXml: requireXml,
      }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Series por sucursal</h2>
        <p className="text-base-content/70 text-sm">
          Letras mayúsculas y números, sin repetirse. Vacía usa la de fábrica. Si cambias una serie, sus folios empiezan en 1; los documentos anteriores
          conservan los suyos. La cuenta de SW, el emisor y el CSD están en Ajustes › Timbrado fiscal.
        </p>
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Sucursal</th>
                {COLUMNS.map((column) => (
                  <th key={column.key}>{column.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.branchId}>
                  <td>
                    <span className="font-medium">{row.branchName}</span> <span className="text-base-content/60 font-mono text-xs">{row.branchCode}</span>
                  </td>
                  {COLUMNS.map((column) => (
                    <td key={column.key}>
                      <input
                        className="input input-sm w-40 font-mono"
                        disabled={!canEdit}
                        placeholder={row.defaults[column.key]}
                        value={row[column.key]}
                        onChange={(event) => set(row.branchId, column.key, event.target.value)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Factura global a público en general</h2>
        <p className="text-base-content/70 text-sm">
          Para ventas de mostrador sin factura: los pedidos marcados &quot;No requiere factura&quot; (o del cliente Público en general) se agrupan por sucursal
          y periodo en un CFDI a XAXX010101000. Al activarla se crea (o se liga) el cliente Público en general. Si un cliente pide después su factura, se
          sustituye la global sin esa venta y se le factura a su nombre.
        </p>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm"
              disabled={!canEdit}
              checked={globalEnabled}
              onChange={(event) => setGlobalEnabled(event.target.checked)}
            />
            Usar factura global
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Periodicidad por omisión</IconLabel></span>
            <select
              className="select select-sm w-48"
              disabled={!canEdit || !globalEnabled}
              value={periodicity}
              onChange={(event) => setPeriodicity(event.target.value as GlobalPeriodicity)}
            >
              {Object.entries(GLOBAL_PERIODICITY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {value} · {label}
                </option>
              ))}
            </select>
          </label>
          {settings.publicClient && (
            <span className="text-base-content/60 text-sm">
              Cliente: <span className="font-mono">{settings.publicClient.code}</span> · {settings.publicClient.name}
            </span>
          )}
        </div>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Proveedores (cuentas por pagar)</h2>
        <div className="flex flex-wrap items-end gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Diferencia aceptada contra las órdenes</IconLabel></span>
            <input
              type="number"
              className="input input-sm w-40 text-right"
              min={0}
              step="any"
              disabled={!canEdit}
              value={tolerance}
              onChange={(event) => setTolerance(event.target.value)}
            />
            <span className="text-base-content/60 text-xs">
              En la moneda de la factura. Si se rebasa, solo quien tenga «Registrar con diferencia» puede registrarla.
            </span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm"
              disabled={!canEdit}
              checked={authorization}
              onChange={(event) => setAuthorization(event.target.checked)}
            />
            Los pagos a proveedores se autorizan antes de pagarlos (programar → autorizar → pagar)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="toggle toggle-sm"
              disabled={!canEdit}
              checked={requireXml}
              onChange={(event) => setRequireXml(event.target.checked)}
            />
            Pedir el XML del proveedor para confirmar sus facturas (las capturadas desde órdenes; no aplica a proveedores extranjeros)
          </label>
        </div>
      </section>

      {error && <p className="text-error text-sm">{error}</p>}
      {canEdit && (
        <div className="flex justify-end">
          <button type="button" className="btn btn-primary btn-sm" onClick={save}>
            Guardar configuración
          </button>
        </div>
      )}
    </div>
  );
}
