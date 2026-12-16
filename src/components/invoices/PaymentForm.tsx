"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPayment, fetchPayable, fetchReceivables } from "@/app/actions/invoices-actions";
import { withLoading } from "@/components/ui/modal/modal";
import { moneyText, type IPayableInvoice } from "@/lib/invoices/interface";
import { paymentHref } from "@/lib/invoices/routes";
import { PAYMENT_FORMS } from "@/lib/sat/catalogs";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });

/**
 * Registrar pago: cliente, sus facturas con saldo (lo más vencido primero) y cuánto se aplica a cada una. "Aplicar
 * importe" reparte un total de la más antigua a la más nueva.
 */
export default function PaymentForm({ initialClientId, initialInvoiceId }: { initialClientId: string; initialInvoiceId: string }) {
  const router = useRouter();
  const [clients, setClients] = useState<{ id: string; code: string; name: string }[]>([]);
  const [clientId, setClientId] = useState(initialClientId);
  const [invoices, setInvoices] = useState<IPayableInvoice[] | null>(null);
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  const [total, setTotal] = useState("");
  const [paidAt, setPaidAt] = useState(today());
  const [paymentForm, setPaymentForm] = useState("03");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    // Clientes con saldo por cobrar (de todas mis sucursales)
    fetchReceivables({}).then((res) => setClients((res.data?.rows ?? []).map((row) => ({ id: row.clientId, code: row.code, name: row.name }))));
  }, []);

  useEffect(() => {
    if (!clientId) return;
    fetchPayable(clientId).then((res) => {
      const list = res.data ?? [];
      setInvoices(list);
      // Desde una factura: su saldo completo
      const from = list.find((item) => item.id === initialInvoiceId);
      if (from) setAmounts({ [from.id]: String(from.balance) });
    });
  }, [clientId, initialInvoiceId]);

  const chooseClient = (id: string) => {
    setClientId(id);
    setInvoices(null);
    setAmounts({});
  };

  // Reparte el importe de la factura más antigua a la más nueva
  const distribute = () => {
    let left = Number(total || 0);
    const next: Record<string, string> = {};
    for (const invoice of invoices ?? []) {
      if (left <= 0) break;
      const apply = Math.min(left, invoice.balance);
      next[invoice.id] = String(Math.round(apply * 100) / 100);
      left = Math.round((left - apply) * 100) / 100;
    }
    setAmounts(next);
    if (left > 0) setError(`Sobran ${moneyText(left)}: el importe rebasa el saldo de las facturas.`);
    else setError("");
  };

  const applied = Object.values(amounts).reduce((sum, value) => sum + Number(value || 0), 0);

  const submit = async () => {
    setError("");
    if (!clientId) return setError("Elige el cliente.");
    const applications = (invoices ?? [])
      .map((invoice) => ({
        invoiceId: invoice.id,
        amount: Math.round(Number(amounts[invoice.id] || 0) * 100) / 100,
        balance: invoice.balance,
        folio: invoice.folio,
      }))
      .filter((item) => item.amount > 0);
    if (!applications.length) return setError("Indica cuánto se aplica a cada factura.");
    const over = applications.find((item) => item.amount > item.balance + 0.005);
    if (over) return setError(`${over.folio}: el saldo es ${moneyText(over.balance)}.`);
    const res = await withLoading(
      createPayment({
        clientId,
        paidAt,
        paymentForm,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
        applications: applications.map(({ invoiceId, amount }) => ({ invoiceId, amount })),
      }),
      "Guardando...",
    );
    if (!res.success || !res.data) return setError(res.message);
    router.push(paymentHref(res.data.id));
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-4">
        <label className="flex flex-col gap-1 text-sm md:col-span-2">
          <span className="font-medium">Cliente *</span>
          <select className="select select-sm w-full" value={clientId} onChange={(event) => chooseClient(event.target.value)}>
            <option value="">{clients.length ? "Elige (clientes con saldo)" : "Sin clientes con saldo"}</option>
            {clients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.code} · {client.name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Fecha del pago *</span>
          <input type="date" className="input input-sm w-full" max={today()} value={paidAt} onChange={(event) => setPaidAt(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Forma de pago *</span>
          <select className="select select-sm w-full" value={paymentForm} onChange={(event) => setPaymentForm(event.target.value)}>
            {PAYMENT_FORMS.filter((item) => item.value !== "99").map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium">Referencia / operación</span>
          <input className="input input-sm w-full" maxLength={100} value={reference} onChange={(event) => setReference(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm md:col-span-3">
          <span className="font-medium">Notas</span>
          <input className="input input-sm w-full" maxLength={2000} value={notes} onChange={(event) => setNotes(event.target.value)} />
        </label>
      </div>

      {clientId && !invoices && <p className="text-base-content/60 text-sm">Cargando facturas...</p>}
      {invoices && !invoices.length && <p className="text-base-content/60 text-sm">El cliente no tiene facturas con saldo.</p>}
      {!!invoices?.length && (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Importe recibido</span>
              <input
                type="number"
                className="input input-sm w-40 text-right"
                min={0}
                step="any"
                value={total}
                onChange={(event) => setTotal(event.target.value)}
              />
            </label>
            <button type="button" className="btn btn-sm" onClick={distribute}>
              Aplicar a lo más antiguo
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="table table-sm">
              <thead>
                <tr>
                  <th>Factura</th>
                  <th>Pedidos</th>
                  <th>Fecha</th>
                  <th>Vence</th>
                  <th>Método</th>
                  <th className="text-right">Total</th>
                  <th className="text-right">Saldo</th>
                  <th className="w-40">Aplicar</th>
                </tr>
              </thead>
              <tbody>
                {invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className="font-mono text-sm">{invoice.folio}</td>
                    <td className="font-mono text-xs">{invoice.orders.join(", ")}</td>
                    <td>{invoice.date}</td>
                    <td className={invoice.overdue ? "text-error font-medium" : ""}>{invoice.dueDate}</td>
                    <td>{invoice.paymentMethod}</td>
                    <td className="text-right tabular-nums">{moneyText(invoice.total)}</td>
                    <td className="text-right tabular-nums">{moneyText(invoice.balance)}</td>
                    <td>
                      <input
                        type="number"
                        className="input input-xs w-32 text-right"
                        min={0}
                        max={invoice.balance}
                        step="any"
                        value={amounts[invoice.id] ?? ""}
                        onChange={(event) => setAmounts((current) => ({ ...current, [invoice.id]: event.target.value }))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3">
        <span className="text-sm">
          Total del pago: <span className="font-semibold">{moneyText(applied)}</span>
        </span>
        {error && <span className="text-error text-sm">{error}</span>}
        <button type="button" className="btn btn-sm" onClick={() => router.back()}>
          Cancelar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Registrar pago
        </button>
      </div>
    </div>
  );
}
