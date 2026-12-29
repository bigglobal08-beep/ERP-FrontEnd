"use client";

import { PackageCheck, PackageX, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchPurchaseLocations, rejectInspection, releaseInspection, returnToSupplier } from "@/app/actions/purchases-actions";
import IconLabel from "@/components/ui/IconLabel";
import StatusHistory from "@/components/ui/history/StatusHistory";
import LabelPrintButton from "@/components/ui/labels/LabelPrintButton";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { DOCUMENT_STATUS_LABELS, moneyText, quantityText, type IInventoryDocument, type IInventoryLine } from "@/lib/inventory/interface";
import type { LabelRow } from "@/lib/labels/interface";
import type { PurchaseOperations } from "@/lib/purchases/interface";
import { ORDERS_PATH, RECEIPTS_PATH } from "@/lib/purchases/routes";

/** Una etiqueta por pieza: por serie, por lote o por cantidad. Lo que se mide (kg, metros) propone una sola. */
const labelRows = (lines: IInventoryLine[]): LabelRow[] =>
  lines.flatMap((line): LabelRow[] => {
    const name = line.product?.name ?? line.productId;
    const sku = line.product?.sku ?? "";
    if (line.serials.length) return line.serials.map((serial) => ({ id: line.productId, name, detail: `${sku} · Serie ${serial}`, copies: 1, serial }));
    const copies = line.product?.decimals ? 1 : Math.max(1, Math.ceil(line.quantity));
    return [{ id: line.productId, name, detail: line.lotName ? `${sku} · Lote ${line.lotName}` : sku, copies, lot: line.lotName, expiry: line.expiryDate }];
  });

type Mode = "release" | "reject" | "return";
const TITLES: Record<Mode, string> = { release: "Liberar de Cuarentena", reject: "Rechazar (devolución)", return: "Devolver al proveedor" };

/** Liberar, rechazar o devolver lo de un renglón: cantidad o series, y a dónde (liberar) o por qué (rechazar y devolver). */
function LineActionDialog({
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
  const pending = line.inspection?.pending ?? 0;
  const max = mode === "return" ? line.quantity - (line.returnedQuantity ?? 0) - pending : pending;
  const serialPool = mode === "return" ? line.serials : (line.inspection?.pendingSerials ?? []);
  const [quantity, setQuantity] = useState(String(max));
  const [serials, setSerials] = useState<string[]>([]);
  const [reason, setReason] = useState("");
  // Devolución: de qué ubicación sale (por defecto, donde se recibió; si ya se acomodó, su rack)
  const [locationId, setLocationId] = useState(line.locationId ?? "");
  const [locations, setLocations] = useState<{ id: string; fullCode: string; name: string; function: string }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode === "return" && line.locationId) {
      fetchPurchaseLocations(doc.warehouseId).then((res) => setLocations((res.data ?? []).filter((item) => item.function !== "quarantine")));
    }
  }, [doc.warehouseId, mode, line.locationId]);

  const submit = async () => {
    setError("");
    const amount = serialLine ? serials.length : Number(quantity);
    if (!(amount > 0)) return setError(serialLine ? "Marca las series." : "Captura la cantidad.");
    if (amount > max) return setError(`Máximo ${max}.`);
    if (mode !== "release" && reason.trim().length < 3) return setError("Escribe el motivo.");
    const common = { lineId: line.id, quantity: amount, ...(serialLine && { serials }) };
    const res = await withLoading(
      mode === "release"
        ? releaseInspection(doc.id, common)
        : mode === "reject"
          ? rejectInspection(doc.id, { ...common, reason: reason.trim() })
          : returnToSupplier(doc.id, {
              reason: reason.trim(),
              lines: [{ lineId: line.id, quantity: amount, ...(serialLine && { serials }), ...(locationId && { locationId }) }],
            }),
      "Guardando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    onDone();
  };

  return (
    <FormDialog title={TITLES[mode]} onClose={onClose}>
      <p className="mb-3 text-sm">
        {line.product?.name ?? line.productId}
        {line.lotName ? ` · lote ${line.lotName}` : ""} · disponible {max}
      </p>
      <div className="flex flex-col gap-3">
        {serialLine ? (
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {serialPool.map((serial) => (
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
            <span className="font-medium"><IconLabel>Cantidad *</IconLabel></span>
            <input type="number" className="input input-sm w-40" min={0} step="any" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
          </label>
        )}
        {mode === "release" && <p className="text-base-content/70 text-sm">Pasa a Recepción y queda en Pendientes de acomodar (Inventario).</p>}
        {mode === "return" && !!locations.length && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Sale de *</IconLabel></span>
            <select className="select select-sm w-full" value={locationId} onChange={(event) => setLocationId(event.target.value)}>
              {locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.fullCode} · {location.name}
                </option>
              ))}
            </select>
            <span className="text-base-content/60 text-xs">Donde está ahora la mercancía (si ya se acomodó, su ubicación)</span>
          </label>
        )}
        {mode !== "release" && (
          <textarea
            className="textarea textarea-sm w-full"
            rows={2}
            maxLength={300}
            placeholder="Motivo (obligatorio)"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
          />
        )}
        <p className="text-base-content/60 text-sm">{mode === "release" ? "Liberó" : "Surtió"}: queda registrado a tu nombre.</p>
        {error && <p className="text-error text-sm">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
            {mode === "release" ? "Liberar" : mode === "reject" ? "Rechazar" : "Devolver"}
          </button>
        </div>
      </div>
    </FormDialog>
  );
}

/** Detalle de una recepción de compra o devolución a proveedor, con inspección de calidad y devoluciones. */
export default function PurchaseReceiptView({
  doc,
  can,
  canLabel,
}: {
  doc: IInventoryDocument;
  can: Pick<PurchaseOperations, "inspect" | "createReturn">;
  /** Imprimir etiquetas pide ver los productos. */
  canLabel: boolean;
}) {
  const router = useRouter();
  const [action, setAction] = useState<{ line: IInventoryLine; mode: Mode } | null>(null);
  const isReceipt = doc.type === "purchase_receipt";

  return (
    <div className="flex flex-col gap-4">
      {action && <LineActionDialog doc={doc} line={action.line} mode={action.mode} onDone={() => router.refresh()} onClose={() => setAction(null)} />}
      {isReceipt && canLabel && (
        <div className="flex justify-end">
          <LabelPrintButton type="label-product" rows={labelRows(doc.lines ?? [])} />
        </div>
      )}
      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <dt className="text-base-content/60"><IconLabel>Orden de compra</IconLabel></dt>
          <dd>
            {doc.purchaseOrderId ? (
              <Link href={`${ORDERS_PATH}?id=${encodeURIComponent(doc.purchaseOrderId)}`} className="link font-mono">
                {doc.purchaseFolio}
              </Link>
            ) : (
              "-"
            )}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Proveedor</IconLabel></dt>
          <dd>{doc.supplierName ?? "-"}</dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Almacén</IconLabel></dt>
          <dd>
            {doc.warehouseCode} · {doc.warehouseName}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Fecha</IconLabel></dt>
          <dd>{doc.date}</dd>
        </div>
        <div>
          <dt className="text-base-content/60">{isReceipt ? "Recibió" : "Surtió"}</dt>
          <dd>{(isReceipt ? doc.receiver?.name : doc.picker?.name) ?? "-"}</dd>
        </div>
        {doc.currency === "USD" && (
          <div>
            <dt className="text-base-content/60"><IconLabel>Tipo de cambio</IconLabel></dt>
            <dd>{doc.exchangeRate}</dd>
          </div>
        )}
        {!isReceipt && (
          <div className="sm:col-span-2">
            <dt className="text-base-content/60"><IconLabel>Motivo</IconLabel></dt>
            <dd>
              {doc.reason}
              {doc.receiptId && (
                <>
                  {" · de la recepción "}
                  <Link href={`${RECEIPTS_PATH}?id=${encodeURIComponent(doc.receiptId)}`} className="link">
                    ver
                  </Link>
                </>
              )}
            </dd>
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
              {isReceipt && <th className="text-right">Devuelto</th>}
              {isReceipt && <th>Inspección</th>}
              {isReceipt && <th />}
            </tr>
          </thead>
          <tbody>
            {(doc.lines ?? []).map((line) => {
              const inspection = line.inspection;
              const returnable = line.quantity - (line.returnedQuantity ?? 0) - (inspection?.pending ?? 0);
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
                  {isReceipt && <td className="text-right tabular-nums">{line.returnedQuantity || "-"}</td>}
                  {isReceipt && (
                    <td className="text-xs">
                      {inspection ? (
                        <>
                          {inspection.pending > 0 && (
                            <span className="badge badge-warning badge-soft badge-xs mr-1">Por inspeccionar {inspection.pending}</span>
                          )}
                          {inspection.released > 0 && <span className="badge badge-success badge-soft badge-xs mr-1">Liberado {inspection.released}</span>}
                          {inspection.rejected > 0 && <span className="badge badge-error badge-soft badge-xs">Rechazado {inspection.rejected}</span>}
                        </>
                      ) : (
                        "-"
                      )}
                    </td>
                  )}
                  {isReceipt && (
                    <td className="whitespace-nowrap text-right">
                      {can.inspect && (inspection?.pending ?? 0) > 0 && (
                        <>
                          <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAction({ line, mode: "release" })}>
                            <PackageCheck className="size-3.5" />
                            Liberar
                          </button>
                          <button type="button" className="btn btn-ghost btn-xs text-error" onClick={() => setAction({ line, mode: "reject" })}>
                            <PackageX className="size-3.5" />
                            Rechazar
                          </button>
                        </>
                      )}
                      {can.createReturn && returnable > 0 && (
                        <button type="button" className="btn btn-ghost btn-xs" onClick={() => setAction({ line, mode: "return" })}>
                          <Undo2 className="size-3.5" />
                          Devolver
                        </button>
                      )}
                    </td>
                  )}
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
