"use client";

import { Ban, FileCode2, FileUp, RefreshCw, Save, Trash2, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  attachSupplierInvoiceXml,
  cancelSupplierInvoice,
  deleteSupplierInvoice,
  fetchBillableOrders,
  fetchExpenseCategories,
  refreshSupplierSat,
  registerSupplierInvoice,
  updateSupplierInvoice,
} from "@/app/actions/payables-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { PaymentPlanTable } from "@/components/suppliers/PaymentTerms";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { currencyText, rateText } from "@/lib/currency";
import {
  SUPPLIER_INVOICE_STATUS_BADGE,
  SUPPLIER_INVOICE_STATUS_LABELS,
  SUPPLIER_PAYMENT_STATUS_BADGE,
  SUPPLIER_PAYMENT_STATUS_LABELS,
  type IBillableOrder,
  type ISupplierInvoice,
} from "@/lib/payables/interface";
import {
  newSupplierPaymentHref,
  supplierDocsPath,
  supplierInvoiceHref,
  supplierPaymentHref,
  supplierXmlHref,
  uploadSupplierInvoiceHref,
} from "@/lib/payables/routes";

export interface SupplierInvoiceCan {
  create: boolean;
  update: boolean;
  delete: boolean;
  register: boolean;
  registerDifference: boolean;
  cancel: boolean;
  schedule: boolean;
  uploadCreditNote: boolean;
}

const dateTime = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: "America/Mexico_City",
      }).format(new Date(value))
    : "-";
const lineKey = (orderId: string, lineId: string) => `${orderId}:${lineId}`;
const round2 = (value: number) => Math.round(value * 100) / 100;

function CancelDialog({ doc, onClose }: { doc: ISupplierInvoice; onClose: () => void }) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const submit = async () => {
    if (reason.trim().length < 3) return setError("Escribe el motivo.");
    const res = await withLoading(cancelSupplierInvoice(doc.kind, doc.id, reason.trim()), "Cancelando...");
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };
  return (
    <FormDialog title={`Cancelar ${doc.folio}`} onClose={onClose}>
      <div className="mb-3 flex flex-col gap-3">
        <p className="text-base-content/70 text-sm">
          Se anula en el ERP (el CFDI lo cancela el proveedor ante el SAT).{" "}
          {doc.kind === "invoice" ? "Lo facturado regresa a las órdenes de compra." : "El importe regresa al saldo de la factura."}
        </p>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Motivo *</IconLabel></span>
          <textarea className="textarea textarea-sm w-full" maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-error btn-sm" onClick={submit}>
          Cancelar documento
        </button>
      </div>
    </FormDialog>
  );
}

/** Borrador de factura: órdenes que factura (y cuánto de cada renglón) o categoría del gasto. */
function DraftEditor({ doc }: { doc: ISupplierInvoice }) {
  const router = useRouter();
  const [mode, setMode] = useState<"orders" | "expense">(doc.expenseCategory ? "expense" : "orders");
  const [orders, setOrders] = useState<IBillableOrder[] | null>(null);
  const [selected, setSelected] = useState<string[]>(doc.purchaseOrders.map((order) => order.id));
  const [quantities, setQuantities] = useState<Record<string, string>>(
    Object.fromEntries((doc.allocations ?? []).map((item) => [lineKey(item.orderId, item.lineId), String(item.quantity)])),
  );
  const [category, setCategory] = useState(doc.expenseCategory ?? "");
  const [categories, setCategories] = useState<string[]>([]);
  const [notes, setNotes] = useState(doc.notes ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchBillableOrders(doc.supplier.id).then((res) => setOrders(res.data ?? []));
    fetchExpenseCategories().then((res) => setCategories(res.data ?? []));
  }, [doc.supplier.id]);

  // Lo ya apartado por este borrador cuenta como disponible para él
  const available = useMemo(() => {
    const map = new Map<string, number>();
    for (const order of orders ?? []) for (const line of order.lines) map.set(lineKey(order.id, line.id), line.available);
    for (const item of doc.allocations ?? []) map.set(lineKey(item.orderId, item.lineId), (map.get(lineKey(item.orderId, item.lineId)) ?? 0) + item.quantity);
    return map;
  }, [orders, doc.allocations]);
  // Órdenes a mostrar: las facturables del proveedor más las ya ligadas (aunque ya no tengan saldo libre)
  const visible = useMemo(() => {
    const list = [...(orders ?? [])];
    for (const item of doc.allocations ?? []) {
      let order = list.find((entry) => entry.id === item.orderId);
      if (!order) {
        order = { id: item.orderId, folio: item.orderFolio, date: "", currency: doc.currency, branchId: doc.branchId, billingStatus: "partial", lines: [] };
        list.push(order);
      }
      if (!order.lines.some((line) => line.id === item.lineId))
        order.lines = [
          ...order.lines,
          {
            id: item.lineId,
            number: item.lineNumber,
            productId: item.productId,
            description: item.description,
            unitPrice: item.unitPrice,
            discount: item.discount,
            available: 0,
            subtotal: 0,
          },
        ];
    }
    return list.filter((order) => order.currency === doc.currency);
  }, [orders, doc.allocations, doc.currency, doc.branchId]);

  const assigned = round2(
    visible
      .filter((order) => selected.includes(order.id))
      .flatMap((order) => order.lines.map((line) => Number(quantities[lineKey(order.id, line.id)] || 0) * line.unitPrice * (1 - line.discount / 100)))
      .reduce((sum, value) => sum + value, 0),
  );
  const target = round2(doc.subtotal - doc.discount);

  const toggleOrder = (order: IBillableOrder) => {
    const on = selected.includes(order.id);
    setSelected((current) => (on ? current.filter((id) => id !== order.id) : [...current, order.id]));
    if (!on)
      setQuantities((current) => ({
        ...current,
        ...Object.fromEntries(
          order.lines.map((line) => [
            lineKey(order.id, line.id),
            current[lineKey(order.id, line.id)] ?? String(available.get(lineKey(order.id, line.id)) ?? 0),
          ]),
        ),
      }));
  };

  const save = async () => {
    setError("");
    if (mode === "expense") {
      if (!category.trim()) return setError("Escribe la categoría del gasto.");
      const res = await withLoading(
        updateSupplierInvoice("invoice", doc.id, { purchaseOrderIds: [], expenseCategory: category.trim(), notes: notes.trim() || null }),
        "Guardando...",
      );
      if (!res.success) return setError(res.message);
      return router.refresh();
    }
    if (!selected.length) return setError("Elige al menos una orden de compra.");
    const sameOrders = selected.length === doc.purchaseOrders.length && selected.every((id) => doc.purchaseOrders.some((order) => order.id === id));
    // Si cambian las órdenes, primero se ligan (propone todo lo recibido) y luego se ajustan las cantidades
    if (!sameOrders) {
      const linked = await withLoading(
        updateSupplierInvoice("invoice", doc.id, { purchaseOrderIds: selected, notes: notes.trim() || null }),
        "Ligando órdenes...",
      );
      if (!linked.success) return setError(linked.message);
    }
    const allocations = visible
      .filter((order) => selected.includes(order.id))
      .flatMap((order) => order.lines.map((line) => ({ orderId: order.id, lineId: line.id, quantity: Number(quantities[lineKey(order.id, line.id)] || 0) })))
      .filter((item) => item.quantity > 0);
    const res = await withLoading(updateSupplierInvoice("invoice", doc.id, { allocations, notes: notes.trim() || null }), "Guardando...");
    if (!res.success) {
      setError(res.message);
      return router.refresh();
    }
    router.refresh();
  };

  return (
    <div className="border-base-300 rounded-box flex flex-col gap-3 border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">¿Qué factura?</h3>
        <div className={`join ${doc.hasXml ? "" : "hidden"}`}>
          <button type="button" className={`btn btn-xs join-item ${mode === "orders" ? "btn-active" : ""}`} onClick={() => setMode("orders")}>
            Órdenes de compra
          </button>
          <button type="button" className={`btn btn-xs join-item ${mode === "expense" ? "btn-active" : ""}`} onClick={() => setMode("expense")}>
            Gasto
          </button>
        </div>
      </div>

      {mode === "expense" ? (
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Categoría del gasto *</IconLabel></span>
          <input
            className="input input-sm w-full md:w-80"
            list="expense-categories-view"
            maxLength={80}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
          <datalist id="expense-categories-view">
            {categories.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </label>
      ) : !orders ? (
        <p className="text-base-content/60 text-sm">Cargando órdenes del proveedor...</p>
      ) : !visible.length ? (
        <p className="text-base-content/60 text-sm">
          El proveedor no tiene órdenes en {doc.currency} con lo recibido sin facturar. Si es un gasto, cámbialo a Gasto.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {visible.map((order) => {
            const on = selected.includes(order.id);
            return (
              <div key={order.id} className="border-base-200 rounded-box border">
                <label className="bg-base-200 flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm">
                  <input type="checkbox" className="checkbox checkbox-sm" checked={on} onChange={() => toggleOrder(order)} />
                  <span className="font-mono font-medium">{order.folio}</span>
                  {order.date && <span className="text-base-content/60 text-xs">{order.date}</span>}
                </label>
                {on && (
                  <table className="table table-xs">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Producto</th>
                        <th className="text-right">Precio</th>
                        <th className="text-right">Por facturar</th>
                        <th className="w-32">Facturar</th>
                        <th className="text-right">Importe</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.lines.map((line) => {
                        const key = lineKey(order.id, line.id);
                        const quantity = Number(quantities[key] || 0);
                        return (
                          <tr key={line.id}>
                            <td>{line.number}</td>
                            <td>{line.description}</td>
                            <td className="text-right tabular-nums">
                              {currencyText(line.unitPrice, doc.currency)}
                              {line.discount > 0 && <span className="text-base-content/60 text-xs"> −{line.discount}%</span>}
                            </td>
                            <td className="text-right tabular-nums">{available.get(key) ?? 0}</td>
                            <td>
                              <input
                                type="number"
                                className="input input-xs w-28 text-right"
                                min={0}
                                max={available.get(key) ?? 0}
                                step="any"
                                value={quantities[key] ?? ""}
                                onChange={(event) => setQuantities((current) => ({ ...current, [key]: event.target.value }))}
                              />
                            </td>
                            <td className="text-right tabular-nums">{currencyText(quantity * line.unitPrice * (1 - line.discount / 100), doc.currency)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            );
          })}
          <div className="flex flex-wrap justify-end gap-4 text-sm">
            <span>
              De las órdenes: <span className="font-semibold tabular-nums">{currencyText(assigned, doc.currency)}</span>
            </span>
            <span>
              Factura (subtotal − descuento): <span className="font-semibold tabular-nums">{currencyText(target, doc.currency)}</span>
            </span>
            <span className={Math.abs(target - assigned) > 0.005 ? "text-warning font-medium" : "text-success"}>
              Diferencia: {currencyText(round2(target - assigned), doc.currency)}
            </span>
          </div>
        </div>
      )}
      <label className="flex flex-col gap-1 text-sm">
        <span className="font-medium"><IconLabel>Notas</IconLabel></span>
        <input className="input input-sm w-full" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </label>
      <div className="flex items-center justify-end gap-3">
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={save}>
          <Save className="size-4" /> Guardar borrador
        </button>
      </div>
    </div>
  );
}

/** Ficha de la factura o nota de crédito del proveedor. */
export default function SupplierInvoiceView({ doc, can }: { doc: ISupplierInvoice; can: SupplierInvoiceCan }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const isDraft = doc.status === "draft";
  const cfdiFolio = [doc.cfdiSeries, doc.cfdiFolio].filter(Boolean).join("-") || "-";

  const register = async () => {
    let allowDifference = false;
    if (doc.kind === "invoice" && doc.differenceExceeded) {
      if (!can.registerDifference)
        return modalError(`La factura difiere de las órdenes por ${currencyText(doc.difference, doc.currency)}: ajusta las cantidades.`);
      const ok = await modalConfirm(`La factura difiere de las órdenes por ${currencyText(doc.difference, doc.currency)}. ¿Confirmarla con esa diferencia?`);
      if (!ok) return;
      allowDifference = true;
    } else if (
      !(await modalConfirm(
        doc.kind === "invoice"
          ? "¿Confirmar la factura? Toma su folio y entra al saldo por pagar."
          : "¿Confirmar la nota? Toma su folio y resta su total del saldo de la factura.",
      ))
    )
      return;
    const res = await withLoading(registerSupplierInvoice(doc.kind, doc.id, allowDifference), "Confirmando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const remove = async () => {
    if (!(await modalConfirm("¿Borrar el borrador?"))) return;
    const res = await withLoading(deleteSupplierInvoice(doc.kind, doc.id), "Borrando...");
    if (!res.success) return modalError(res.message);
    router.push(supplierDocsPath(doc.kind));
  };

  const attachXml = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 850_000) return modalError("El archivo es demasiado grande para ser un CFDI.");
    const res = await withLoading(attachSupplierInvoiceXml(doc.kind, doc.id, await file.text(), file.name), "Leyendo el XML...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const checkSat = async () => {
    const res = await withLoading(refreshSupplierSat(doc.kind, doc.id), "Consultando al SAT...");
    if (!res.success) return modalError(res.message);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-2">
        {isDraft && can.register && (
          <button type="button" className="btn btn-primary btn-sm" onClick={register}>
            Confirmar
          </button>
        )}
        {doc.kind === "invoice" && doc.status === "registered" && doc.balance > 0.005 && can.schedule && (
          <Link href={newSupplierPaymentHref(doc.supplier.id, doc.id)} className="btn btn-sm">
            <Wallet className="size-4" /> Programar pago
          </Link>
        )}
        {doc.kind === "invoice" && doc.status === "registered" && can.uploadCreditNote && (
          <Link href={uploadSupplierInvoiceHref("credit_note")} className="btn btn-ghost btn-sm">
            Subir nota de crédito
          </Link>
        )}
        {doc.hasXml ? (
          <>
            <a href={supplierXmlHref(doc.id, doc.kind)} className="btn btn-ghost btn-sm">
              <FileCode2 className="size-4" /> XML
            </a>
            <button type="button" className="btn btn-ghost btn-sm" onClick={checkSat}>
              <RefreshCw className="size-4" /> Estatus SAT
            </button>
          </>
        ) : (
          doc.status !== "cancelled" &&
          can.update && (
            <label className="btn btn-sm">
              <FileUp className="size-4" /> Adjuntar XML del proveedor
              <input type="file" accept=".xml,text/xml,application/xml" className="hidden" onChange={(event) => attachXml(event.target.files?.[0])} />
            </label>
          )
        )}
        {isDraft && can.delete && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={remove}>
            <Trash2 className="size-4" /> Borrar
          </button>
        )}
        {doc.status === "registered" && can.cancel && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setCancelling(true)}>
            <Ban className="size-4" /> Cancelar
          </button>
        )}
      </div>

      {doc.satStatus && doc.satStatus.state !== "Vigente" && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          El SAT reporta este CFDI como «{doc.satStatus.state}» (consultado {dateTime(doc.satStatus.checkedAt)}).
        </div>
      )}
      {doc.hasXml && !doc.satStatus && <div className="alert alert-soft text-sm">No se pudo consultar el estatus en el SAT al subirlo: usa «Estatus SAT».</div>}
      {!doc.hasXml && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Capturada desde las órdenes de compra, sin XML: los importes son los de las órdenes. Adjunta el XML cuando el proveedor lo mande (se valida y se
          compara contra lo de las órdenes).
        </div>
      )}
      {doc.kind === "invoice" && isDraft && doc.differenceExceeded && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          Lo facturado difiere de las órdenes por {currencyText(doc.difference, doc.currency)} (más que la tolerancia de la empresa).
        </div>
      )}

      <div className="grid gap-3 text-sm md:grid-cols-4">
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Proveedor</IconLabel></div>
          <div className="font-medium">{doc.supplier.name}</div>
          <div className="font-mono text-xs">{doc.supplier.rfc}</div>
        </div>
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Folio del proveedor · fecha</IconLabel></div>
          <div className="font-mono">{cfdiFolio}</div>
          <div>{doc.date}</div>
        </div>
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>UUID</IconLabel></div>
          <div className="font-mono text-xs break-all">{doc.uuid ?? "Sin XML"}</div>
        </div>
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Método · forma de pago</IconLabel></div>
          <div>
            {doc.paymentMethod ?? "-"} · {doc.paymentForm ?? "-"}
          </div>
          {doc.kind === "invoice" && (
            <div className={doc.overdue ? "text-error font-medium" : ""}>
              Vence {doc.dueDate}
              {doc.creditDays ? ` (${doc.creditDays} días)` : ""}
            </div>
          )}
        </div>
        {doc.currency === "USD" && (
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Moneda</IconLabel></div>
            <div>USD · TC {rateText(doc.exchangeRate)}</div>
          </div>
        )}
        {doc.related && (
          <div>
            <div className="text-base-content/60 text-xs"><IconLabel>Acredita a</IconLabel></div>
            <Link href={supplierInvoiceHref(doc.related.invoiceId)} className="link font-mono">
              {doc.related.folio ?? doc.related.uuid.slice(0, 8)}
            </Link>
          </div>
        )}
        {!isDraft && doc.kind === "invoice" && (
          <div>
            <div className="text-base-content/60 text-xs">{doc.expenseCategory ? "Gasto" : "Órdenes de compra"}</div>
            <div className="font-mono text-xs">{doc.expenseCategory ?? doc.purchaseOrders.map((order) => order.folio).join(", ")}</div>
          </div>
        )}
        {!isDraft && doc.notes && (
          <div className="md:col-span-2">
            <div className="text-base-content/60 text-xs"><IconLabel>Notas</IconLabel></div>
            <div>{doc.notes}</div>
          </div>
        )}
      </div>

      {isDraft && doc.kind === "invoice" && can.update && <DraftEditor doc={doc} />}

      <div className="overflow-x-auto">
        <h3 className="mb-1 font-semibold">{doc.hasXml ? "Conceptos del XML" : "Conceptos (de las órdenes)"}</h3>
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Clave</th>
              <th>Descripción</th>
              <th className="text-right">Cantidad</th>
              <th>Unidad</th>
              <th className="text-right">Precio</th>
              <th className="text-right">Descuento</th>
              <th className="text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            {(doc.lines ?? []).map((line) => (
              <tr key={line.id}>
                <td className="font-mono text-xs">
                  {line.productCode}
                  {line.identification && <div className="text-base-content/60">{line.identification}</div>}
                </td>
                <td>{line.description}</td>
                <td className="text-right tabular-nums">{line.quantity}</td>
                <td>{line.unit ?? line.unitCode}</td>
                <td className="text-right tabular-nums">{currencyText(line.unitPrice, doc.currency)}</td>
                <td className="text-right tabular-nums">{line.discount ? currencyText(line.discount, doc.currency) : "-"}</td>
                <td className="text-right tabular-nums">{currencyText(line.amount, doc.currency)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            {[
              ["Subtotal", doc.subtotal],
              ["Descuento", -doc.discount],
              ["Impuestos trasladados", doc.transferred],
              ["Impuestos retenidos", -doc.withheld],
              ["Total", doc.total],
              ...(doc.kind === "invoice" && doc.status === "registered" ? [["Saldo", doc.balance] as [string, number]] : []),
              ...(doc.discountTaken ? [["Descuento por pronto pago", -doc.discountTaken] as [string, number]] : []),
            ]
              .filter(([label, value]) => value || label === "Total" || label === "Saldo")
              .map(([label, value]) => (
                <tr key={label as string}>
                  <td colSpan={6} className="text-right">
                    {label}
                  </td>
                  <td className="text-right tabular-nums">{currencyText(value as number, doc.currency)}</td>
                </tr>
              ))}
          </tfoot>
        </table>
      </div>

      {!isDraft && !!doc.allocations?.length && (
        <div className="overflow-x-auto">
          <h3 className="mb-1 font-semibold">Lo facturado de las órdenes</h3>
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Orden</th>
                <th>#</th>
                <th>Producto</th>
                <th className="text-right">Cantidad</th>
                <th className="text-right">Importe</th>
              </tr>
            </thead>
            <tbody>
              {doc.allocations.map((item) => (
                <tr key={lineKey(item.orderId, item.lineId)}>
                  <td className="font-mono text-xs">{item.orderFolio}</td>
                  <td>{item.lineNumber}</td>
                  <td>{item.description}</td>
                  <td className="text-right tabular-nums">{item.quantity}</td>
                  <td className="text-right tabular-nums">{currencyText(item.subtotal, doc.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {Math.abs(doc.difference) >= 0.005 && (
            <p className="text-warning text-sm">Diferencia contra la factura: {currencyText(doc.difference, doc.currency)}</p>
          )}
        </div>
      )}

      {doc.paymentPlan && (
        <div>
          <h3 className="mb-1 font-semibold">Pronto pago (condiciones de la orden de compra)</h3>
          <PaymentPlanTable plan={doc.paymentPlan} currency={doc.currency} baseLabel="Desde la fecha de la factura" />
        </div>
      )}

      {(!!doc.payments.length || !!doc.creditNotes.length) && (
        <div className="grid gap-4 md:grid-cols-2">
          {!!doc.payments.length && (
            <div>
              <h3 className="mb-1 font-semibold">Pagos</h3>
              <ul className="text-sm">
                {doc.payments.map((payment) => (
                  <li key={payment.id} className="flex items-center gap-2">
                    <Link href={supplierPaymentHref(payment.id)} className="link font-mono">
                      {payment.folio}
                    </Link>
                    <span className={`badge badge-soft badge-xs ${SUPPLIER_PAYMENT_STATUS_BADGE[payment.status]}`}>
                      {SUPPLIER_PAYMENT_STATUS_LABELS[payment.status]}
                    </span>
                    <span className="text-base-content/60">{payment.paidDate ?? payment.scheduledDate}</span>
                    <span className="ml-auto tabular-nums">{currencyText(payment.amount, doc.currency)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!!doc.creditNotes.length && (
            <div>
              <h3 className="mb-1 font-semibold">Notas de crédito</h3>
              <ul className="text-sm">
                {doc.creditNotes.map((note) => (
                  <li key={note.id} className="flex items-center gap-2">
                    <Link href={supplierInvoiceHref(note.id, "credit_note")} className="link font-mono">
                      {note.folio ?? "Borrador"}
                    </Link>
                    <span className={`badge badge-soft badge-xs ${SUPPLIER_INVOICE_STATUS_BADGE[note.status]}`}>
                      {SUPPLIER_INVOICE_STATUS_LABELS[note.status]}
                    </span>
                    <span className="text-base-content/60">{note.date}</span>
                    <span className="ml-auto tabular-nums">{currencyText(note.total, doc.currency)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div>
        <h3 className="mb-1 font-semibold">Historial</h3>
        <ul className="text-base-content/70 text-xs">
          {doc.statusHistory.map((item, index) => (
            <li key={index}>
              {dateTime(item.at)} · {SUPPLIER_INVOICE_STATUS_LABELS[item.status]}
              {item.note ? ` · ${item.note}` : ""}
            </li>
          ))}
        </ul>
      </div>

      {cancelling && <CancelDialog doc={doc} onClose={() => setCancelling(false)} />}
    </div>
  );
}
