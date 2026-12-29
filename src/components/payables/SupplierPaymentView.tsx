"use client";

import { Ban, CheckCircle2, FileCode2, FileUp, Pencil, Undo2, Wallet } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchExchangeRate } from "@/app/actions/currency-actions";
import {
  attachSupplierRep,
  authorizeSupplierPayment,
  cancelSupplierPayment,
  paySupplierPayment,
  unauthorizeSupplierPayment,
} from "@/app/actions/payables-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalPrompt, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import { currencyText, rateText } from "@/lib/currency";
import { SUPPLIER_PAYMENT_STATUS_LABELS, type ISupplierPayment } from "@/lib/payables/interface";
import { editSupplierPaymentHref, supplierInvoiceHref, supplierRepHref } from "@/lib/payables/routes";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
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

export interface SupplierPaymentCan {
  schedule: boolean;
  edit: boolean;
  authorize: boolean;
  pay: boolean;
  cancel: boolean;
  attachRep: boolean;
}

/** Registrar que se pagó: día, referencia, cuenta y tipo de cambio (si hay dólares). */
function PayDialog({ payment, onClose }: { payment: ISupplierPayment; onClose: () => void }) {
  const router = useRouter();
  const usesUsd = payment.currency === "USD" || payment.applications.some((item) => item.currency === "USD");
  const [paidDate, setPaidDate] = useState(today());
  const [reference, setReference] = useState(payment.reference ?? "");
  const [account, setAccount] = useState(payment.account ?? "");
  const [rate, setRate] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!usesUsd) return;
    fetchExchangeRate(paidDate).then((res) => setRate(res.data?.rate ? String(res.data.rate) : ""));
  }, [usesUsd, paidDate]);

  const submit = async () => {
    setError("");
    if (usesUsd && !(Number(rate) > 0)) return setError("Captura el tipo de cambio del día del pago.");
    const res = await withLoading(
      paySupplierPayment(payment.id, {
        paidDate,
        reference: reference.trim() || null,
        account: account.trim() || null,
        exchangeRate: usesUsd ? Number(rate) : null,
      }),
      "Registrando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <FormDialog title={`Pagar ${payment.folio}`} onClose={onClose}>
      <div className="mb-3 grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Día del pago *</IconLabel></span>
          <input type="date" className="input input-sm w-full" max={today()} value={paidDate} onChange={(event) => setPaidDate(event.target.value)} />
        </label>
        {usesUsd && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Tipo de cambio *</IconLabel></span>
            <input type="number" className="input input-sm w-full text-right" step="0.0001" value={rate} onChange={(event) => setRate(event.target.value)} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Referencia / operación</IconLabel></span>
          <input className="input input-sm w-full" maxLength={120} value={reference} onChange={(event) => setReference(event.target.value)} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Cuenta</IconLabel></span>
          <input className="input input-sm w-full" maxLength={120} value={account} onChange={(event) => setAccount(event.target.value)} />
        </label>
      </div>
      <p className="text-base-content/70 mb-3 text-sm">
        Se resta {currencyText(payment.amount + payment.discountTotal, payment.currency)} del saldo de las facturas.
      </p>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Registrar pago
        </button>
      </div>
    </FormDialog>
  );
}

/** Ficha del pago a proveedor: facturas, pasos (programado → autorizado → pagado) y complemento del proveedor. */
export default function SupplierPaymentView({ payment, can }: { payment: ISupplierPayment; can: SupplierPaymentCan }) {
  const router = useRouter();
  const requiresAuthorization = payment.requiresAuthorization;
  const [paying, setPaying] = useState(false);
  const pending = payment.status === "scheduled" || payment.status === "authorized";
  const payable = payment.status === "authorized" || (payment.status === "scheduled" && !requiresAuthorization);

  const run = async (task: Promise<{ success: boolean; message: string }>, loading: string) => {
    const res = await withLoading(task, loading);
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  const authorize = async () => {
    if (!(await modalConfirm(`¿Autorizar el pago ${payment.folio} por ${currencyText(payment.amount, payment.currency)}?`))) return;
    await run(authorizeSupplierPayment(payment.id), "Autorizando...");
  };
  const unauthorize = async () => {
    const reason = await modalPrompt("¿Por qué se quita la autorización?", { label: "Motivo", minLength: 3, maxLength: 500 });
    if (reason) await run(unauthorizeSupplierPayment(payment.id, reason), "Guardando...");
  };
  const cancel = async () => {
    const reason = await modalPrompt(
      payment.status === "paid" ? "¿Cancelar el pago? El saldo regresa a las facturas." : "¿Cancelar el pago programado? Se libera el saldo de las facturas.",
      { label: "Motivo", minLength: 3, maxLength: 500 },
    );
    if (reason) await run(cancelSupplierPayment(payment.id, reason), "Cancelando...");
  };
  const uploadRep = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 850_000) return modalError("El archivo es demasiado grande para ser un CFDI.");
    await run(attachSupplierRep(payment.id, await file.text()), "Leyendo el complemento...");
  };

  const fx = payment.fxDifference;
  return (
    <div className="flex flex-col gap-4">
      {paying && <PayDialog payment={payment} onClose={() => setPaying(false)} />}
      <ul className="steps steps-horizontal text-xs">
        <li className="step step-primary">Programado</li>
        {(requiresAuthorization || payment.authorizedBy) && (
          <li className={`step ${payment.status === "authorized" || payment.status === "paid" ? "step-primary" : ""}`}>Autorizado</li>
        )}
        <li className={`step ${payment.status === "paid" ? "step-primary" : ""}`}>Pagado</li>
      </ul>

      <div className="flex flex-wrap gap-2">
        {payment.status === "scheduled" && requiresAuthorization && can.authorize && (
          <button type="button" className="btn btn-primary btn-sm" onClick={authorize}>
            <CheckCircle2 className="size-4" /> Autorizar
          </button>
        )}
        {payable && can.pay && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setPaying(true)}>
            <Wallet className="size-4" /> Pagar
          </button>
        )}
        {pending && can.edit && (
          <Link href={editSupplierPaymentHref(payment.id)} className="btn btn-ghost btn-sm">
            <Pencil className="size-4" /> Cambiar
          </Link>
        )}
        {payment.status === "authorized" && can.authorize && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={unauthorize}>
            <Undo2 className="size-4" /> Quitar autorización
          </button>
        )}
        {payment.status === "paid" && can.attachRep && (
          <label className="btn btn-ghost btn-sm">
            <FileUp className="size-4" /> {payment.rep ? "Reemplazar complemento" : "Subir complemento de pago"}
            <input type="file" accept=".xml,text/xml,application/xml" className="hidden" onChange={(event) => uploadRep(event.target.files?.[0])} />
          </label>
        )}
        {payment.rep && (
          <a href={supplierRepHref(payment.id)} className="btn btn-ghost btn-sm">
            <FileCode2 className="size-4" /> Complemento
          </a>
        )}
        {payment.status !== "cancelled" && can.cancel && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={cancel}>
            <Ban className="size-4" /> Cancelar
          </button>
        )}
      </div>

      {payment.needsRep && payment.applications.length > 0 && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Si alguna factura es PPD, el proveedor debe mandarte su complemento de pago: súbelo aquí cuando llegue.
        </div>
      )}

      <div className="grid gap-3 text-sm md:grid-cols-4">
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Proveedor</IconLabel></div>
          <div className="font-medium">{payment.supplier.name}</div>
          <div className="font-mono text-xs">{payment.supplier.rfc}</div>
        </div>
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Programado · pagado</IconLabel></div>
          <div>
            {payment.scheduledDate} · {payment.paidDate ?? "-"}
          </div>
        </div>
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Forma · cuenta · referencia</IconLabel></div>
          <div>{[payment.paymentForm, payment.account, payment.reference].filter(Boolean).join(" · ")}</div>
        </div>
        <div>
          <div className="text-base-content/60 text-xs"><IconLabel>Importe</IconLabel></div>
          <div className="font-semibold">{currencyText(payment.amount, payment.currency)}</div>
          {payment.status === "paid" && payment.exchangeRate !== 1 && <div className="text-xs">TC {rateText(payment.exchangeRate)}</div>}
          {Math.abs(fx) >= 0.005 && (
            <div className={`text-xs ${fx > 0 ? "text-success" : "text-error"}`}>
              Diferencia cambiaria {currencyText(fx, "MXN")} ({fx > 0 ? "ganancia" : "pérdida"})
            </div>
          )}
        </div>
        {payment.rep && (
          <div className="md:col-span-2">
            <div className="text-base-content/60 text-xs"><IconLabel>Complemento del proveedor</IconLabel></div>
            <div className="font-mono text-xs">{payment.rep.uuid}</div>
          </div>
        )}
        {payment.notes && (
          <div className="md:col-span-2">
            <div className="text-base-content/60 text-xs"><IconLabel>Notas</IconLabel></div>
            <div>{payment.notes}</div>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Factura</th>
              <th>UUID</th>
              <th className="text-right">Pagado de la factura</th>
              <th className="text-right">Pronto pago</th>
              {payment.status === "paid" && <th className="text-right">En la moneda del pago</th>}
            </tr>
          </thead>
          <tbody>
            {payment.applications.map((item) => (
              <tr key={item.invoiceId}>
                <td>
                  <Link href={supplierInvoiceHref(item.invoiceId)} className="link font-mono text-sm">
                    {item.folio}
                  </Link>
                  {item.currency === "USD" && <div className="text-base-content/60 text-xs">TC factura {rateText(item.invoiceExchangeRate)}</div>}
                </td>
                <td className="font-mono text-xs">{item.uuid}</td>
                <td className="text-right tabular-nums">{currencyText(item.amount, item.currency)}</td>
                <td className="text-right tabular-nums">{item.discount ? currencyText(item.discount, item.currency) : "-"}</td>
                {payment.status === "paid" && <td className="text-right tabular-nums">{currencyText(item.paidAmount, payment.currency)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div>
        <h3 className="mb-1 font-semibold">Historial</h3>
        <ul className="text-base-content/70 text-xs">
          {payment.statusHistory.map((item, index) => (
            <li key={index}>
              {dateTime(item.at)} · {SUPPLIER_PAYMENT_STATUS_LABELS[item.status]}
              {item.note ? ` · ${item.note}` : ""}
            </li>
          ))}
          {payment.cancelReason && <li>Motivo de cancelación: {payment.cancelReason}</li>}
        </ul>
      </div>
    </div>
  );
}
