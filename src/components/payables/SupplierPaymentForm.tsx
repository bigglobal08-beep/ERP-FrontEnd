"use client";

import IconLabel from "@/components/ui/IconLabel";
import useBranchLock from "@/hooks/useBranchLock";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchPayables, fetchPayableSupplierInvoices, saveSupplierPayment } from "@/app/actions/payables-actions";
import { withLoading } from "@/components/ui/modal/modal";
import { currencyText, type Currency } from "@/lib/currency";
import type { IPayableSupplierInvoice, ISupplierPayment } from "@/lib/payables/interface";
import { supplierPaymentHref } from "@/lib/payables/routes";
import { PAYMENT_FORMS } from "@/lib/sat/catalogs";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
const round2 = (value: number) => Math.round(value * 100) / 100;

/**
 * Programar (o cambiar) un pago a proveedor: sus facturas con saldo libre (lo que vence primero arriba), cuánto se paga
 * de cada una y el descuento por pronto pago que da el proveedor según el día programado.
 */
export default function SupplierPaymentForm({
  payment,
  initialSupplierId,
  initialInvoiceId,
}: {
  payment: ISupplierPayment | null;
  initialSupplierId: string;
  initialInvoiceId: string;
}) {
  // Documento de la sucursal actual: no se cambia de sucursal mientras se captura
  useBranchLock(true);
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<{ id: string; code: string; name: string }[]>([]);
  const [supplierId, setSupplierId] = useState(payment?.supplier.id ?? initialSupplierId);
  const [invoices, setInvoices] = useState<IPayableSupplierInvoice[] | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>(
    Object.fromEntries((payment?.applications ?? []).map((item) => [item.invoiceId, String(item.amount)])),
  );
  const [discounts, setDiscounts] = useState<Record<string, string>>(
    Object.fromEntries((payment?.applications ?? []).map((item) => [item.invoiceId, item.discount ? String(item.discount) : ""])),
  );
  const [scheduledDate, setScheduledDate] = useState(payment?.scheduledDate ?? today());
  const [currency, setCurrency] = useState<Currency>(payment?.currency ?? "MXN");
  const [paymentForm, setPaymentForm] = useState(payment?.paymentForm ?? "03");
  const [account, setAccount] = useState(payment?.account ?? "");
  const [reference, setReference] = useState(payment?.reference ?? "");
  const [notes, setNotes] = useState(payment?.notes ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchPayables({}).then((res) =>
      setSuppliers((res.data?.rows ?? []).map((row) => ({ id: row.supplier.id, code: row.supplier.code, name: row.supplier.name }))),
    );
  }, []);

  useEffect(() => {
    if (!supplierId) return;
    fetchPayableSupplierInvoices(supplierId, scheduledDate, payment?.id, paymentForm).then((res) => {
      const list = res.data ?? [];
      setInvoices(list);
      // Desde una factura: su saldo libre (menos el pronto pago sugerido)
      const from = list.find((item) => item.id === initialInvoiceId);
      if (from && !payment) {
        const discount = from.suggestedDiscount?.amount ?? 0;
        setAmounts({ [from.id]: String(round2(from.available - discount)) });
        setDiscounts({ [from.id]: discount ? String(discount) : "" });
        setCurrency(from.currency);
      }
    });
  }, [supplierId, scheduledDate, paymentForm, initialInvoiceId, payment]);

  const chooseSupplier = (id: string) => {
    setSupplierId(id);
    setInvoices(null);
    setAmounts({});
    setDiscounts({});
  };

  const payInFull = (invoice: IPayableSupplierInvoice) => {
    const discount = invoice.suggestedDiscount?.amount ?? 0;
    setAmounts((current) => ({ ...current, [invoice.id]: String(round2(invoice.available - discount)) }));
    setDiscounts((current) => ({ ...current, [invoice.id]: discount ? String(discount) : "" }));
  };

  const selected = (invoices ?? []).filter((invoice) => Number(amounts[invoice.id] || 0) > 0);
  const currencies = new Set(selected.map((invoice) => invoice.currency));
  const total = round2(selected.reduce((sum, invoice) => sum + Number(amounts[invoice.id] || 0), 0));
  const discountTotal = round2(selected.reduce((sum, invoice) => sum + Number(discounts[invoice.id] || 0), 0));

  const submit = async () => {
    setError("");
    if (!supplierId) return setError("Elige el proveedor.");
    if (!selected.length) return setError("Indica cuánto se paga de cada factura.");
    const over = selected.find((invoice) => Number(amounts[invoice.id] || 0) + Number(discounts[invoice.id] || 0) > invoice.available + 0.005);
    if (over) return setError(`${over.folio}: se pueden pagar ${currencyText(over.available, over.currency)}.`);
    if (currencies.size > 1 && currency !== "MXN") return setError("Hay facturas en pesos y en dólares: el pago debe ser en pesos.");
    const wrong = selected.find((invoice) => invoice.currency !== currency && currency !== "MXN");
    if (wrong) return setError(`${wrong.folio} es en ${wrong.currency}: págala en ${wrong.currency} o en pesos.`);
    const res = await withLoading(
      saveSupplierPayment(payment?.id ?? null, {
        supplierId,
        scheduledDate,
        currency,
        paymentForm,
        account: account.trim() || null,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
        applications: selected.map((invoice) => ({
          invoiceId: invoice.id,
          amount: round2(Number(amounts[invoice.id] || 0)),
          discount: round2(Number(discounts[invoice.id] || 0)),
        })),
      }),
      "Guardando...",
    );
    if (!res.success || !res.data) return setError(res.message);
    router.push(supplierPaymentHref(res.data.id));
  };

  return (
    <div className="flex flex-col gap-4">
      {payment?.status === "authorized" && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          El pago ya está autorizado: si lo cambias, regresa a programado y hay que volver a autorizarlo.
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium"><IconLabel>Proveedor *</IconLabel></span>
          <select className="select select-sm w-full" value={supplierId} disabled={!!payment} onChange={(event) => chooseSupplier(event.target.value)}>
            <option value="">{suppliers.length ? "Elige (proveedores con saldo)" : "Sin proveedores con saldo"}</option>
            {suppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.code} · {supplier.name}
              </option>
            ))}
            {payment && !suppliers.some((supplier) => supplier.id === payment.supplier.id) && (
              <option value={payment.supplier.id}>{payment.supplier.name}</option>
            )}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Pagar el día *</IconLabel></span>
          <input type="date" className="input input-sm w-full" value={scheduledDate} onChange={(event) => setScheduledDate(event.target.value)} />
        </label>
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
          <span className="font-medium"><IconLabel>Moneda del pago</IconLabel></span>
          <select className="select select-sm w-full" value={currency} onChange={(event) => setCurrency(event.target.value as Currency)}>
            <option value="MXN">MXN · Pesos</option>
            <option value="USD">USD · Dólares</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Cuenta de donde sale</IconLabel></span>
          <input
            className="input input-sm w-full"
            maxLength={120}
            placeholder="Ej. BBVA 1234"
            value={account}
            onChange={(event) => setAccount(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Referencia</IconLabel></span>
          <input className="input input-sm w-full" maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Notas</IconLabel></span>
          <input className="input input-sm w-full" maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>

      {supplierId && !invoices && <p className="text-base-content/60 text-sm">Cargando facturas...</p>}
      {invoices && !invoices.length && <p className="text-base-content/60 text-sm">El proveedor no tiene facturas con saldo libre (sin programar).</p>}
      {!!invoices?.length && (
        <div className="overflow-x-auto">
          <table className="table table-sm">
            <thead>
              <tr>
                <th>Factura</th>
                <th>Órdenes / gasto</th>
                <th>Vence</th>
                <th className="text-right">Total</th>
                <th className="text-right">Saldo libre</th>
                <th className="w-32">Pagar</th>
                <th className="w-32">Pronto pago</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td>
                    <div className="font-mono text-sm">{invoice.folio}</div>
                    <div className="text-base-content/60 font-mono text-xs">{invoice.cfdiFolio}</div>
                  </td>
                  <td className="text-xs">{invoice.expenseCategory ?? invoice.purchaseFolios.join(", ")}</td>
                  <td className={invoice.overdue ? "text-error font-medium" : ""}>{invoice.dueDate}</td>
                  <td className="text-right tabular-nums">{currencyText(invoice.total, invoice.currency)}</td>
                  <td className="text-right tabular-nums">
                    {currencyText(invoice.available, invoice.currency)}
                    {invoice.reserved > 0 && <div className="text-base-content/60 text-xs">programado {currencyText(invoice.reserved, invoice.currency)}</div>}
                  </td>
                  <td>
                    <input
                      type="number"
                      className="input input-xs w-28 text-right"
                      min={0}
                      step="any"
                      value={amounts[invoice.id] ?? ""}
                      onChange={(event) => setAmounts((current) => ({ ...current, [invoice.id]: event.target.value }))}
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      className="input input-xs w-28 text-right"
                      min={0}
                      step="any"
                      value={discounts[invoice.id] ?? ""}
                      onChange={(event) => setDiscounts((current) => ({ ...current, [invoice.id]: event.target.value }))}
                    />
                    {invoice.suggestedDiscount && (
                      <div className="text-success text-xs">
                        {invoice.suggestedDiscount.percent}% = {currencyText(invoice.suggestedDiscount.amount, invoice.currency)}
                      </div>
                    )}
                  </td>
                  <td>
                    <button type="button" className="btn btn-ghost btn-xs" onClick={() => payInFull(invoice)}>
                      Todo
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <span className="text-sm">
          A pagar: <span className="font-semibold">{currencies.size === 1 ? currencyText(total, [...currencies][0]) : total.toFixed(2)}</span>
          {discountTotal > 0 && <span className="text-success ml-2">Pronto pago: {discountTotal.toFixed(2)}</span>}
          {currencies.has("USD") && currency === "MXN" && (
            <span className="text-base-content/60 ml-2">(los dólares se convierten al tipo de cambio del día en que se pague)</span>
          )}
        </span>
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={() => router.back()}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          {payment ? "Guardar" : "Programar pago"}
        </button>
      </div>
    </div>
  );
}
