"use client";

import { Ban, FileCode2, FileText, Mail, Stamp } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelPayment, stampPaymentRep } from "@/app/actions/invoices-actions";
import IconLabel from "@/components/ui/IconLabel";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import DocumentWhatsappButton from "@/components/whatsapp/DocumentWhatsappDialog";
import { currencyText, rateText } from "@/lib/currency";
import { CANCEL_MOTIVES, type IPayment } from "@/lib/invoices/interface";
import { INVOICES_DOWNLOAD_PATH, invoiceHref } from "@/lib/invoices/routes";
import { EmailDialog, EmailLog } from "./EmailDialog";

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
const HISTORY_LABELS: Record<string, string> = {
  applied: "Aplicado",
  cancelled: "Cancelado",
  rep_stamped: "Complemento timbrado",
  rep_cancelled: "Complemento cancelado",
};

/** Cancelar el pago: motivo (y del SAT si su complemento está timbrado con SW). */
function CancelDialog({ payment, onClose }: { payment: IPayment; onClose: () => void }) {
  const router = useRouter();
  const [motive, setMotive] = useState("02");
  const [substitution, setSubstitution] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const withSat = payment.repStatus === "stamped" && payment.rep?.provider === "sw-sapien";
  const submit = async () => {
    setError("");
    if (reason.trim().length < 3) return setError("Escribe el motivo.");
    if (withSat && motive === "01" && substitution.trim().length !== 36) return setError("Motivo 01: escribe el UUID que lo sustituye.");
    const res = await withLoading(
      cancelPayment(payment.id, { motive, substitution: motive === "01" ? substitution.trim() : null, reason: reason.trim() }),
      "Cancelando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };
  return (
    <FormDialog title={`Cancelar pago ${payment.folio}`} onClose={onClose}>
      <div className="mb-3 flex flex-col gap-3">
        <p className="text-base-content/70 text-sm">
          Los saldos regresan a las facturas{payment.repStatus === "stamped" ? " y se cancela su complemento de pago" : ""}.
        </p>
        {withSat && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>Motivo del SAT *</IconLabel></span>
            <select className="select select-sm w-full" value={motive} onChange={(event) => setMotive(event.target.value)}>
              {CANCEL_MOTIVES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {withSat && motive === "01" && (
          <input
            className="input input-sm w-full font-mono"
            maxLength={36}
            placeholder="UUID que lo sustituye"
            value={substitution}
            onChange={(event) => setSubstitution(event.target.value)}
          />
        )}
        <textarea
          className="textarea textarea-sm w-full"
          rows={2}
          maxLength={300}
          placeholder="Motivo (obligatorio)"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-error btn-sm" onClick={submit}>
          Cancelar pago
        </button>
      </div>
    </FormDialog>
  );
}

/** Ficha del pago: facturas aplicadas (parcialidad y saldos), complemento de pago y bitácora. */
export default function PaymentView({ payment, can }: { payment: IPayment; can: { stampRep: boolean; cancel: boolean; email: boolean } }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [mailing, setMailing] = useState(false);

  const stampRep = async () => {
    if (!(await modalConfirm("¿Timbrar el complemento de pago de las facturas PPD de este pago?"))) return;
    const res = await withLoading(stampPaymentRep(payment.id), "Timbrando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-4">
      {cancelling && <CancelDialog payment={payment} onClose={() => setCancelling(false)} />}
      {mailing && (
        <EmailDialog
          target={{ kind: "payment", id: payment.id }}
          title={`Mandar el complemento de ${payment.folio} por correo`}
          onClose={() => setMailing(false)}
        />
      )}
      <div className="flex flex-wrap items-center gap-2">
        {payment.status === "applied" && payment.repStatus === "pending" && can.stampRep && (
          <button type="button" className="btn btn-primary btn-sm" onClick={stampRep}>
            <Stamp className="size-4" />
            Timbrar complemento de pago
          </button>
        )}
        {payment.status === "applied" && can.cancel && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setCancelling(true)}>
            <Ban className="size-4" />
            Cancelar
          </button>
        )}
        <div className="flex-1" />
        {payment.status === "applied" && payment.repStatus === "stamped" && can.email && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMailing(true)}>
              <Mail className="size-4" />
              Correo
            </button>
            <DocumentWhatsappButton target={{ kind: "payment", id: payment.id }} title={`Mandar el complemento de ${payment.folio} por WhatsApp`} />
          </>
        )}
        {payment.rep && (
          <a href={`${INVOICES_DOWNLOAD_PATH}?kind=payment-xml&id=${payment.id}`} className="btn btn-ghost btn-sm">
            <FileCode2 className="size-4" />
            XML del complemento
          </a>
        )}
        <a href={`${INVOICES_DOWNLOAD_PATH}?kind=payment-pdf&id=${payment.id}`} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
          <FileText className="size-4" />
          PDF
        </a>
      </div>

      {payment.status === "applied" && payment.repStatus === "pending" && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          Este pago incluye facturas PPD: falta timbrar su complemento de pago (el SAT pide emitirlo a más tardar el día 5 del mes siguiente).
        </div>
      )}
      {payment.status === "cancelled" && payment.cancellation && (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          Cancelado ({dateTime(payment.cancellation.at)}): {payment.cancellation.reason}
          {payment.cancellation.satCode === "201" ? " · cancelación del complemento recibida por el SAT" : ""}
        </div>
      )}

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <dt className="text-base-content/60"><IconLabel>Cliente</IconLabel></dt>
          <dd>
            <span className="font-medium">{payment.client.name}</span> · {payment.client.rfc}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Fecha del pago</IconLabel></dt>
          <dd>{dateTime(payment.paidAt)}</dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Importe</IconLabel></dt>
          <dd className="font-semibold">
            {currencyText(payment.amount, payment.currency)}
            {payment.currency !== "MXN" && <span className="text-base-content/60 font-normal"> · TC {rateText(payment.exchangeRate)}</span>}
            {Math.abs(payment.fxDifference ?? 0) >= 0.005 && (
              <div className={`text-xs font-normal ${payment.fxDifference > 0 ? "text-success" : "text-error"}`}>
                Diferencia cambiaria: {currencyText(payment.fxDifference, "MXN")} ({payment.fxDifference > 0 ? "ganancia" : "pérdida"})
              </div>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Forma de pago</IconLabel></dt>
          <dd>{payment.paymentForm}</dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Referencia</IconLabel></dt>
          <dd>{payment.reference ?? "-"}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-base-content/60"><IconLabel>Complemento de pago</IconLabel></dt>
          <dd>
            {payment.rep ? (
              <>
                <span className="font-mono">{payment.rep.uuid}</span>
                <span className="text-base-content/60 text-xs">
                  {" "}
                  · {payment.rep.provider === "simulated" ? "simulado" : `SW ${payment.rep.environment === "test" ? "pruebas" : "producción"}`} ·{" "}
                  {dateTime(payment.rep.stampedAt)}
                </span>
              </>
            ) : payment.repStatus === "none" ? (
              "No lleva (facturas PUE)"
            ) : (
              "Sin timbrar"
            )}
          </dd>
        </div>
        {payment.notes && (
          <div className="sm:col-span-2">
            <dt className="text-base-content/60"><IconLabel>Notas</IconLabel></dt>
            <dd>{payment.notes}</dd>
          </div>
        )}
      </dl>

      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th>Factura</th>
              <th>UUID</th>
              <th>Método</th>
              <th className="text-right">Parcialidad</th>
              <th className="text-right">Saldo anterior</th>
              <th className="text-right">Pagado</th>
              <th className="text-right">Saldo insoluto</th>
            </tr>
          </thead>
          <tbody>
            {payment.applications.map((item) => (
              <tr key={item.invoiceId}>
                <td>
                  <Link href={invoiceHref(item.invoiceId)} className="link font-mono text-sm">
                    {item.folio}
                  </Link>
                </td>
                <td className="font-mono text-xs">{item.uuid}</td>
                <td>{item.paymentMethod}</td>
                <td className="text-right tabular-nums">{item.installment}</td>
                <td className="text-right tabular-nums">{currencyText(item.previousBalance, item.currency)}</td>
                <td className="text-right tabular-nums">
                  {currencyText(item.amount, item.currency)}
                  {item.currency !== payment.currency && <div className="text-base-content/60 text-xs">{currencyText(item.paidAmount, payment.currency)}</div>}
                </td>
                <td className="text-right tabular-nums">{currencyText(item.newBalance, item.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <EmailLog emails={payment.emails ?? []} />

      <ul className="timeline timeline-vertical timeline-compact text-sm">
        {payment.statusHistory.map((item, index) => (
          <li key={`${item.at}-${index}`}>
            {index > 0 && <hr />}
            <div className="timeline-middle text-primary">●</div>
            <div className="timeline-end mb-2">
              <span className="font-medium">{HISTORY_LABELS[item.status] ?? item.status}</span>
              <span className="text-base-content/70">
                {" "}
                · {dateTime(item.at)}
                {item.byName ? ` · ${item.byName}` : ""}
                {item.note ? ` · ${item.note}` : ""}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
