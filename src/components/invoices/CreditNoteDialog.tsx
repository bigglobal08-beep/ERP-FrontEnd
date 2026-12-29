"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createCreditNote, fetchCreditable } from "@/app/actions/invoices-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { withLoading } from "@/components/ui/modal/modal";
import { moneyText, type CreditReason, type ICreditable, type IInvoice } from "@/lib/invoices/interface";
import { invoiceHref } from "@/lib/invoices/routes";
import { PAYMENT_FORMS } from "@/lib/sat/catalogs";

/**
 * Nota de crédito de una factura timbrada: por devolución (renglones de la factura; marcar una devolución del
 * cliente llena sus cantidades) o por bonificación (importe antes de IVA). Se crea en borrador y se abre para timbrarla.
 */
export default function CreditNoteDialog({ invoice, onClose }: { invoice: IInvoice; onClose: () => void }) {
  const router = useRouter();
  const [data, setData] = useState<ICreditable | null>(null);
  const [reason, setReason] = useState<CreditReason>("return");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [returnIds, setReturnIds] = useState<string[]>([]);
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [paymentForm, setPaymentForm] = useState(invoice.paymentMethod === "PUE" ? invoice.paymentForm : "17");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchCreditable(invoice.id).then((res) => {
      if (!res.success || !res.data) return setError(res.message);
      setData(res.data);
      if (!res.data.returns.length) setReason("discount");
    });
  }, [invoice.id]);

  // Marcar una devolución suma sus cantidades a los renglones de la factura
  const toggleReturn = (id: string, checked: boolean) => {
    const item = data?.returns.find((entry) => entry.id === id);
    if (!item) return;
    setReturnIds((current) => (checked ? [...current, id] : current.filter((value) => value !== id)));
    setQuantities((current) => {
      const next = { ...current };
      for (const line of item.lines) {
        if (!line.invoiceLineId) continue;
        const value = Number(next[line.invoiceLineId] || 0) + (checked ? line.quantity : -line.quantity);
        next[line.invoiceLineId] = value > 0 ? String(value) : "";
      }
      return next;
    });
  };

  const estimate = (() => {
    if (!data) return 0;
    if (reason === "discount") return Number(amount || 0) * (1 + data.taxFactor);
    return data.lines.reduce(
      (sum, line) => sum + Number(quantities[line.invoiceLineId] || 0) * line.unitPrice * (1 - line.discount / 100) * (1 + line.taxFactor),
      0,
    );
  })();

  const submit = async () => {
    setError("");
    if (!data) return;
    if (reason === "return") {
      const lines = data.lines
        .map((line) => ({ invoiceLineId: line.invoiceLineId, quantity: Number(quantities[line.invoiceLineId] || 0), max: line.available }))
        .filter((line) => line.quantity > 0);
      if (!lines.length) return setError("Indica lo que se acredita.");
      const over = lines.find((line) => line.quantity > line.max);
      if (over) return setError(`Un renglón rebasa lo que se puede acreditar (${over.max}).`);
    } else if (!(Number(amount) > 0)) return setError("Captura el importe antes de impuestos.");
    if (estimate > data.balance + 0.005) return setError(`La nota (${moneyText(estimate)}) rebasa el saldo disponible (${moneyText(data.balance)}).`);
    if (!paymentForm || paymentForm === "99") return setError("Elige la forma de pago (ej. 17 Compensación).");
    const res = await withLoading(
      createCreditNote(invoice.id, {
        reason,
        ...(reason === "return"
          ? {
              lines: data.lines
                .map((line) => ({ invoiceLineId: line.invoiceLineId, quantity: Number(quantities[line.invoiceLineId] || 0) }))
                .filter((line) => line.quantity > 0),
              returnIds,
            }
          : { amount: Number(amount), description: description.trim() || null }),
        paymentForm,
        notes: notes.trim() || null,
      }),
      "Guardando...",
    );
    if (!res.success || !res.data) return setError(res.message);
    onClose();
    router.push(invoiceHref(res.data.id, "credit_note"));
  };

  return (
    <FormDialog title={`Nota de crédito · factura ${invoice.folio}`} wide onClose={onClose}>
      {!data ? (
        <p className="text-base-content/60 text-sm">{error || "Cargando..."}</p>
      ) : (
        <div className="flex flex-col gap-3">
          <div role="tablist" className="tabs tabs-box tabs-sm w-fit">
            <button type="button" role="tab" className={`tab ${reason === "return" ? "tab-active" : ""}`} onClick={() => setReason("return")}>
              Por devolución
            </button>
            <button type="button" role="tab" className={`tab ${reason === "discount" ? "tab-active" : ""}`} onClick={() => setReason("discount")}>
              Por bonificación
            </button>
          </div>
          <p className="text-base-content/70 text-sm">Saldo disponible de la factura: {moneyText(data.balance)}</p>

          {reason === "return" ? (
            <>
              {data.returns.length > 0 && (
                <div className="flex flex-col gap-1 text-sm">
                  <span className="font-medium">Devoluciones del cliente sin nota</span>
                  {data.returns.map((item) => (
                    <label key={item.id} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        className="checkbox checkbox-xs"
                        checked={returnIds.includes(item.id)}
                        onChange={(event) => toggleReturn(item.id, event.target.checked)}
                      />
                      <span className="font-mono">{item.folio}</span>
                      <span className="text-base-content/60">
                        {item.date} · {item.reason ?? "-"} · {item.lines.map((line) => `${line.quantity} ${line.description ?? ""}`).join(", ")}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              <div className="overflow-x-auto">
                <table className="table table-sm">
                  <thead>
                    <tr>
                      <th className="w-10 text-right">#</th>
                      <th>Producto</th>
                      <th className="text-right">Facturado</th>
                      <th className="text-right">Acreditado</th>
                      <th className="text-right">Precio</th>
                      <th className="w-32">Acreditar</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.lines.map((line) => (
                      <tr key={line.invoiceLineId}>
                        <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber}</td>
                        <td>
                          {line.description}
                          <span className="text-base-content/60 font-mono text-xs"> · {line.orderFolio}</span>
                        </td>
                        <td className="text-right tabular-nums">{line.quantity}</td>
                        <td className="text-right tabular-nums">{line.credited || "-"}</td>
                        <td className="text-right tabular-nums">{moneyText(line.unitPrice)}</td>
                        <td>
                          <input
                            type="number"
                            className="input input-xs w-28 text-right"
                            min={0}
                            max={line.available}
                            step="any"
                            disabled={!line.available}
                            placeholder={`hasta ${line.available}`}
                            value={quantities[line.invoiceLineId] ?? ""}
                            onChange={(event) => setQuantities((current) => ({ ...current, [line.invoiceLineId]: event.target.value }))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="grid gap-3 md:grid-cols-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium"><IconLabel>Importe antes de impuestos *</IconLabel></span>
                <input
                  type="number"
                  className="input input-sm w-full text-right"
                  min={0}
                  step="any"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm md:col-span-2">
                <span className="font-medium"><IconLabel>Concepto</IconLabel></span>
                <input
                  className="input input-sm w-full"
                  maxLength={1000}
                  placeholder={`Bonificación sobre la factura ${invoice.folio}`}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>
              <p className="text-base-content/60 text-sm md:col-span-3">
                Lleva los impuestos de la factura; si trae varios juegos (ej. 16 % y 0 %), el importe se reparte en proporción.
              </p>
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Forma de pago *</IconLabel></span>
              <select className="select select-sm w-full" value={paymentForm} onChange={(event) => setPaymentForm(event.target.value)}>
                {PAYMENT_FORMS.filter((item) => item.value !== "99").map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium"><IconLabel>Notas</IconLabel></span>
              <input className="input input-sm w-full" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
            </label>
          </div>

          {error && <p className="text-error text-sm">{error}</p>}
          <div className="flex items-center justify-end gap-2">
            <span className="text-base-content/70 mr-auto text-sm">Total estimado con impuestos: {moneyText(estimate)}</span>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
              Crear borrador
            </button>
          </div>
        </div>
      )}
    </FormDialog>
  );
}
