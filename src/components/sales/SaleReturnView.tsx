"use client";

import { PackageCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchSaleStockKeepers, inspectSaleReturn } from "@/app/actions/sales-actions";
import StatusHistory from "@/components/ui/history/StatusHistory";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { DOCUMENT_STATUS_LABELS, moneyText, quantityText, type IInventoryDocument, type IInventoryLine } from "@/lib/inventory/interface";
import type { IStockKeeperOption } from "@/lib/sales/interface";
import { SALE_ORDERS_PATH, shipmentHref } from "@/lib/sales/routes";

type Mode = "release" | "scrap";

/** Liberar o mandar a Merma lo que está en Cuarentena de un renglón: cantidad o series, quién y (Merma) por qué. */
function InspectDialog({
  doc,
  line,
  mode,
  onDone,
  onClose,
}: {
  doc: IInventoryDocument;
  line: IInventoryLine;
  mode: Mode;
  onDone: () => void;
  onClose: () => void;
}) {
  const serialLine = line.serials.length > 0;
  const max = line.inspection?.pending ?? 0;
  const [quantity, setQuantity] = useState(String(max));
  const [serials, setSerials] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  const [pickerId, setPickerId] = useState("");
  const [keepers, setKeepers] = useState<IStockKeeperOption[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSaleStockKeepers(doc.branchId).then((res) => setKeepers(res.data ?? []));
  }, [doc.branchId]);

  const submit = async () => {
    setError("");
    const amount = serialLine ? serials.length : Number(quantity);
    if (!(amount > 0)) return setError(serialLine ? "Marca las series." : "Captura la cantidad.");
    if (amount > max) return setError(`Máximo ${max}.`);
    if (!pickerId) return setError("Elige quién lo hizo.");
    if (mode === "scrap" && reason.trim().length < 3) return setError("Escribe el motivo.");
    const res = await withLoading(
      inspectSaleReturn(doc.id, mode, {
        lineId: line.id,
        quantity: amount,
        ...(serialLine && { serials }),
        pickerId,
        ...(mode === "scrap" && { reason: reason.trim() }),
      }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    onDone();
  };

  return (
    <FormDialog title={mode === "release" ? "Liberar de Cuarentena" : "Mandar a Merma"} onClose={onClose}>
      <p className="mb-3 text-sm">
        {line.product?.name ?? line.productId}
        {line.lotName ? ` · lote ${line.lotName}` : ""} · por inspeccionar {max}
      </p>
      <div className="flex flex-col gap-3">
        {serialLine ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {(line.inspection?.pendingSerials ?? []).map((serial) => (
              <label key={serial} className="flex items-center gap-1 text-sm">
                <input
                  type="checkbox"
                  className="checkbox checkbox-xs"
                  checked={serials.includes(serial)}
                  onChange={(event) => setSerials((current) => (event.target.checked ? [...current, serial] : current.filter((item) => item !== serial)))}
                />
                {serial}
              </label>
            ))}
          </div>
        ) : (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Cantidad *</span>
            <input type="number" className="input input-sm w-40" min={0} step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
        )}
        <p className="text-base-content/70 text-sm">
          {mode === "release"
            ? "Pasa a Recepción y queda en Pendientes de acomodar (Inventario): vuelve a estar a la venta al acomodarse."
            : "Se traspasa al almacén de Merma de la sucursal."}
        </p>
        {mode === "scrap" && (
          <textarea
            className="textarea textarea-sm w-full"
            rows={2}
            maxLength={300}
            placeholder="Motivo (obligatorio)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{mode === "release" ? "Liberó *" : "Mandó a Merma *"}</span>
          <select className="select select-sm w-full" value={pickerId} onChange={(event) => setPickerId(event.target.value)}>
            <option value="">Elige</option>
            {keepers.map((keeper) => (
              <option key={keeper.id} value={keeper.id}>
                {keeper.name}
                {keeper.position ? ` · ${keeper.position}` : ""}
              </option>
            ))}
          </select>
        </label>
        {error && <p className="text-error text-sm">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className={`btn btn-sm ${mode === "scrap" ? "btn-error" : "btn-primary"}`} onClick={submit}>
            {mode === "release" ? "Liberar" : "Mandar a Merma"}
          </button>
        </div>
      </div>
    </FormDialog>
  );
}

/** Detalle de una devolución de cliente: de qué pedido y envío, quién la recibió, el motivo y la inspección por renglón. */
export default function SaleReturnView({ doc, canInspect }: { doc: IInventoryDocument; canInspect: boolean }) {
  const router = useRouter();
  const [action, setAction] = useState<{ line: IInventoryLine; mode: Mode } | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {action && <InspectDialog doc={doc} line={action.line} mode={action.mode} onDone={() => router.refresh()} onClose={() => setAction(null)} />}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-base-content/60">Pedido</dt>
          <dd>
            {doc.saleOrderId ? (
              <Link href={`${SALE_ORDERS_PATH}?id=${encodeURIComponent(doc.saleOrderId)}`} className="link font-mono">
                {doc.saleFolio}
              </Link>
            ) : (
              "-"
            )}
            {doc.shipmentId && (
              <>
                {" · "}
                <Link href={shipmentHref(doc.shipmentId)} className="link">
                  ver envío
                </Link>
              </>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60">Cliente</dt>
          <dd>{doc.clientName ?? "-"}</dd>
        </div>
        <div>
          <dt className="text-base-content/60">Almacén</dt>
          <dd>
            {doc.warehouseCode} · {doc.warehouseName}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60">Fecha</dt>
          <dd>{doc.date}</dd>
        </div>
        <div>
          <dt className="text-base-content/60">Recibió</dt>
          <dd>{doc.receiver?.name ?? "-"}</dd>
        </div>
        <div>
          <dt className="text-base-content/60">Motivo</dt>
          <dd>{doc.reason ?? "-"}</dd>
        </div>
        {doc.notes && (
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-base-content/60">Notas</dt>
            <dd>{doc.notes}</dd>
          </div>
        )}
      </dl>

      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th className="w-10 text-right">#</th>
              <th>Producto</th>
              <th>Lote / series</th>
              <th>Ubicación</th>
              <th className="text-right">Cantidad</th>
              <th className="text-right">Costo unit.</th>
              <th>Inspección</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(doc.lines ?? []).map((line) => {
              const inspection = line.inspection;
              return (
                <tr key={line.id}>
                  <td className="text-base-content/60 text-right tabular-nums">{line.orderLineNumber ?? "-"}</td>
                  <td>{line.product ? `${line.product.sku ? `${line.product.sku} · ` : ""}${line.product.name}` : line.productId}</td>
                  <td className="text-xs">{line.lotName ?? (line.serials.length ? line.serials.join(", ") : "-")}</td>
                  <td>{line.locationCode ?? "-"}</td>
                  <td className="text-right tabular-nums">
                    {quantityText(line.quantity, line.product?.decimals ?? 0)} {line.product?.uom ?? ""}
                  </td>
                  <td className="text-right tabular-nums">{moneyText(line.postedUnitCost ?? line.unitCost ?? null)}</td>
                  <td className="text-xs">
                    {inspection ? (
                      <>
                        {inspection.pending > 0 && <span className="badge badge-warning badge-soft badge-xs mr-1">Por inspeccionar {inspection.pending}</span>}
                        {inspection.released > 0 && <span className="badge badge-success badge-soft badge-xs mr-1">Liberado {inspection.released}</span>}
                        {inspection.rejected > 0 && <span className="badge badge-error badge-soft badge-xs">Merma {inspection.rejected}</span>}
                      </>
                    ) : (
                      <span className="text-base-content/60">Entró directo (sin Cuarentena)</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap text-right">
                    {canInspect && (inspection?.pending ?? 0) > 0 && (
                      <>
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAction({ line, mode: "release" })}>
                          <PackageCheck className="size-3.5" />
                          Liberar
                        </button>
                        <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => setAction({ line, mode: "scrap" })}>
                          <Trash2 className="size-3.5" />
                          Merma
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <StatusHistory items={doc.statusHistory ?? []} labels={DOCUMENT_STATUS_LABELS} />
    </div>
  );
}
