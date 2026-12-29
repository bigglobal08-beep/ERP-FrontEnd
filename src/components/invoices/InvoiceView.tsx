"use client";

import { Ban, CheckCircle2, Mail, FileCode2, FileMinus, Pencil, RefreshCw, Replace, Stamp, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { cancelInvoice, confirmInvoice, deleteInvoice, refreshCancellation, stampInvoice, substituteInvoice } from "@/app/actions/invoices-actions";
import IconLabel from "@/components/ui/IconLabel";
import PdfButtons from "@/components/ui/documents/PdfButtons";
import FormDialog from "@/components/ui/modal/FormDialog";
import { modalConfirm, modalError, modalSuccess, withLoading } from "@/components/ui/modal/modal";
import DocumentWhatsappButton from "@/components/whatsapp/DocumentWhatsappDialog";
import {
  CANCEL_MOTIVES,
  CREDIT_REASON_LABELS,
  GLOBAL_PERIODICITY_LABELS,
  INVOICE_PAYMENT_LABELS,
  INVOICE_STATUS_BADGE,
  INVOICE_STATUS_LABELS,
  type IInvoice,
  type InvoiceOperations,
} from "@/lib/invoices/interface";
import { ADVANCES_PATH, CREDIT_NOTES_PATH, INVOICES_DOWNLOAD_PATH, INVOICES_PATH, invoiceHref, newPaymentHref, PAYMENTS_PATH } from "@/lib/invoices/routes";
import { SALE_RETURNS_PATH } from "@/lib/sales/routes";
import { currencyText, rateText } from "@/lib/currency";
import CreditNoteDialog from "./CreditNoteDialog";
import { EmailDialog, EmailLog } from "./EmailDialog";
import { SALE_ORDERS_PATH } from "@/lib/sales/routes";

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

/** Cancelar: motivo del SAT, UUID que la sustituye (motivo 01) y motivo interno. */
function CancelDialog({ invoice, defaults, onClose }: { invoice: IInvoice; defaults?: { motive: string; substitution: string }; onClose: () => void }) {
  const router = useRouter();
  const [motive, setMotive] = useState(defaults?.motive ?? "02");
  const [substitution, setSubstitution] = useState(defaults?.substitution ?? "");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  // Confirmada sin timbrar: se cancela en el ERP (el folio queda usado), sin ir al SAT
  const unstamped = invoice.status === "confirmed";
  const submit = async () => {
    setError("");
    if (!unstamped && motive === "01" && substitution.trim().length !== 36) return setError("Motivo 01: escribe el UUID de la factura que la sustituye.");
    if (reason.trim().length < 3) return setError("Escribe el motivo.");
    const res = await withLoading(
      cancelInvoice(invoice.kind, invoice.id, {
        motive: unstamped ? "02" : motive,
        substitution: !unstamped && motive === "01" ? substitution.trim() : null,
        reason: reason.trim(),
      }),
      "Cancelando...",
    );
    if (!res.success) return setError(res.message);
    onClose();
    await modalSuccess(res.message);
    router.refresh();
  };
  return (
    <FormDialog title={`Cancelar ${invoice.kind === "credit_note" ? "nota de crédito" : "factura"} ${invoice.folio}`} onClose={onClose}>
      <div className="mb-3 flex flex-col gap-3">
        {unstamped && (
          <p className="text-base-content/70 text-sm">Aún no está timbrada: se cancela solo en el sistema y su folio queda usado (no se reutiliza).</p>
        )}
        {invoice.stamp?.provider === "sw-sapien" && (
          <p className="text-base-content/70 text-sm">Se solicita la cancelación al SAT con SW sapien; según el monto, el cliente puede tener que aceptarla.</p>
        )}
        <label className={`flex flex-col gap-1 text-sm ${unstamped ? "hidden" : ""}`}>
          <span className="font-medium">Motivo del SAT *</span>
          <select className="select select-sm w-full" value={motive} onChange={(event) => setMotive(event.target.value)}>
            {CANCEL_MOTIVES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        {!unstamped && motive === "01" && (
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium"><IconLabel>UUID de la factura que la sustituye *</IconLabel></span>
            <input className="input input-sm w-full font-mono" maxLength={36} value={substitution} onChange={(event) => setSubstitution(event.target.value)} />
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          <span className="font-medium"><IconLabel>Motivo *</IconLabel></span>
          <textarea className="textarea textarea-sm w-full" rows={2} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-error btn-sm" onClick={submit}>
          Cancelar {invoice.kind === "credit_note" ? "nota" : "factura"}
        </button>
      </div>
    </FormDialog>
  );
}

/**
 * Sustituir la factura global sacando ventas (ej. el cliente pidió su factura nominativa): se marcan las que salen; la
 * sustituta (04) lleva las demás y, al timbrarla, se cancela la original. Luego la venta se factura a nombre del cliente.
 */
function GlobalSubstituteDialog({ invoice, onClose }: { invoice: IInvoice; onClose: () => void }) {
  const router = useRouter();
  const [excluded, setExcluded] = useState<string[]>([]);
  const [error, setError] = useState("");
  const toggle = (id: string, checked: boolean) => setExcluded((current) => (checked ? [...current, id] : current.filter((item) => item !== id)));
  const submit = async () => {
    setError("");
    if (excluded.length >= invoice.orders.length) return setError("Debe quedar al menos una venta (si salen todas, cancela la global).");
    const res = await withLoading(substituteInvoice(invoice.id, excluded), "Creando...");
    if (!res.success || !res.data) return setError(res.message);
    onClose();
    router.push(invoiceHref(res.data.id));
  };
  return (
    <FormDialog title={`Sustituir la factura global ${invoice.folio}`} onClose={onClose}>
      <div className="mb-3 flex flex-col gap-3 text-sm">
        <p className="text-base-content/70">
          Marca las ventas que salen de la global (el cliente pidió su factura). Se crea la sustituta en borrador con las demás; al timbrarla se cancela esta
          con motivo 01. Después factura cada venta a nombre del cliente (Nueva factura › Venta de mostrador).
        </p>
        <div className="max-h-72 overflow-y-auto">
          {invoice.orders.map((order) => (
            <label key={order.id} className="flex items-center gap-2 py-1">
              <input
                type="checkbox"
                className="checkbox checkbox-sm"
                checked={excluded.includes(order.id)}
                onChange={(event) => toggle(order.id, event.target.checked)}
              />
              <span className="font-mono">{order.folio}</span>
            </label>
          ))}
        </div>
      </div>
      {error && <p className="text-error mb-3 text-sm">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-sm" onClick={onClose}>
          Cerrar
        </button>
        <button type="button" className="btn btn-primary btn-sm" onClick={submit}>
          Crear sustituta{excluded.length ? ` sin ${excluded.length} venta${excluded.length > 1 ? "s" : ""}` : ""}
        </button>
      </div>
    </FormDialog>
  );
}

/** Ficha de la factura: acciones (editar, timbrar, borrar, cancelar, XML y PDF), datos fiscales, conceptos y bitácora. */
export default function InvoiceView({ invoice, can }: { invoice: IInvoice; can: InvoiceOperations }) {
  const router = useRouter();
  const [cancelling, setCancelling] = useState(false);
  const [crediting, setCrediting] = useState(false);
  const [substitutingGlobal, setSubstitutingGlobal] = useState(false);
  const [mailing, setMailing] = useState(false);
  // Importes en la moneda de la factura (USD con su sufijo)
  const money = (value: number) => currencyText(value, invoice.currency);
  const isDraft = invoice.status === "draft";
  const isNote = invoice.kind === "credit_note";
  const isAdvance = invoice.kind === "advance";
  // Lo propio de las facturas (editar, notas, cobros, sustituir) no aplica a notas ni anticipos
  const notInvoice = isNote || isAdvance;
  const label = isNote ? "nota de crédito" : isAdvance ? "anticipo" : "factura";

  const confirm = async () => {
    if (!(await modalConfirm(`¿Confirmar ${isAdvance ? "el" : "la"} ${label} por ${money(invoice.total)}? Toma su folio y ya no se edita; se timbra después.`)))
      return;
    const res = await withLoading(confirmInvoice(invoice.kind, invoice.id), "Confirmando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };
  const stamp = async () => {
    const question = isDraft
      ? `¿Timbrar ${isAdvance ? "el" : "la"} ${label} por ${money(invoice.total)}? Se confirma con su folio y ya no se edita.`
      : `¿Timbrar ${isAdvance ? "el" : "la"} ${label} ${invoice.folio} por ${money(invoice.total)}?`;
    if (!(await modalConfirm(question))) return;
    const res = await withLoading(stampInvoice(invoice.kind, invoice.id), "Timbrando...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };
  const substitute = async () => {
    if (invoice.global) return setSubstitutingGlobal(true);
    if (!(await modalConfirm("¿Crear la sustituta? Se copia esta factura en borrador para corregirla; al timbrarla se cancela esta con motivo 01."))) return;
    const res = await withLoading(substituteInvoice(invoice.id), "Creando...");
    if (!res.success || !res.data) return modalError(res.message);
    router.push(`${INVOICES_PATH}?id=${encodeURIComponent(res.data.id)}&view_type=form`);
  };
  const checkStatus = async () => {
    const res = await withLoading(refreshCancellation(invoice.kind, invoice.id), "Consultando al SAT...");
    if (!res.success) return modalError(res.message);
    await modalSuccess(res.message);
    router.refresh();
  };
  const remove = async () => {
    if (!(await modalConfirm(`¿Borrar el borrador de la ${label}?`))) return;
    const res = await withLoading(deleteInvoice(invoice.kind, invoice.id), "Borrando...");
    if (!res.success) return modalError(res.message);
    router.push(isNote ? CREDIT_NOTES_PATH : isAdvance ? ADVANCES_PATH : INVOICES_PATH);
  };

  return (
    <div className="flex flex-col gap-4">
      {cancelling && (
        <CancelDialog
          invoice={invoice}
          defaults={invoice.substitutedBy?.uuid ? { motive: "01", substitution: invoice.substitutedBy.uuid } : undefined}
          onClose={() => setCancelling(false)}
        />
      )}
      {isAdvance && invoice.advance && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Anticipo recibido el {invoice.advance.paidAt.slice(0, 10)}
          {invoice.advance.orderFolio ? ` para el pedido ${invoice.advance.orderFolio}` : ""}.{" "}
          {isDraft
            ? "Timbralo para que quede como saldo a favor del cliente."
            : `Por aplicar ${money(invoice.advance.available)} · aplicado ${money(invoice.advance.applied)}. Se aplica al capturar la factura de la venta (sección Anticipos).`}
        </div>
      )}
      {invoice.kind === "invoice" && invoice.advances?.length > 0 && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Anticipos aplicados (relación 07):{" "}
          {invoice.advances.map((item) => (
            <Link key={item.advanceId} href={invoiceHref(item.advanceId, "advance")} className="link mr-2 font-mono">
              {item.folio} ({money(item.amount)})
            </Link>
          ))}
          {isDraft ? "Al timbrar se emiten sus notas de aplicación (forma 30)." : ""}
        </div>
      )}
      {!isNote && invoice.related?.relationType === "04" && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Sustituye a la factura{" "}
          <Link href={invoiceHref(invoice.related.invoiceId)} className="link font-mono">
            {invoice.related.folio}
          </Link>{" "}
          (UUID {invoice.related.uuid}).{isDraft ? " Al timbrarla se cancela esa factura con motivo 01." : ""}
        </div>
      )}
      {invoice.substitutedBy && invoice.status !== "cancelled" && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          Sustituida por la factura{" "}
          <Link href={invoiceHref(invoice.substitutedBy.id)} className="link font-mono">
            {invoice.substitutedBy.folio ?? "(borrador)"}
          </Link>
          {invoice.substitutedBy.status === "stamped" && invoice.status === "stamped"
            ? ": falta cancelar esta factura (motivo 01 con el UUID de la sustituta)."
            : "."}
        </div>
      )}
      {invoice.status === "cancelling" && (
        <div role="alert" className="alert alert-warning alert-soft text-sm">
          Cancelación en proceso: el SAT recibió la solicitud y puede estar esperando la aceptación del cliente.
          {invoice.cancellation?.lastCheck
            ? ` Última consulta: ${invoice.cancellation.lastCheck.cancelStatus ?? invoice.cancellation.lastCheck.state} (${dateTime(invoice.cancellation.lastCheck.at)}).`
            : ""}
        </div>
      )}
      {mailing && (
        <EmailDialog target={{ kind: invoice.kind, id: invoice.id }} title={`Mandar ${label} ${invoice.folio} por correo`} onClose={() => setMailing(false)} />
      )}
      {substitutingGlobal && <GlobalSubstituteDialog invoice={invoice} onClose={() => setSubstitutingGlobal(false)} />}
      {invoice.global && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Factura global a público en general · {GLOBAL_PERIODICITY_LABELS[invoice.global.periodicity]} del {invoice.global.from} al {invoice.global.to} (meses{" "}
          {invoice.global.months}, {invoice.global.year}) · {invoice.orders.length} venta{invoice.orders.length === 1 ? "" : "s"} de mostrador, un concepto por
          venta. {isDraft ? "Se marca cobrada al timbrarla. El SAT pide emitirla dentro de las 24 horas siguientes al cierre del periodo." : ""}
        </div>
      )}
      {crediting && <CreditNoteDialog invoice={invoice} onClose={() => setCrediting(false)} />}
      {isNote && invoice.related && (
        <div role="alert" className="alert alert-info alert-soft text-sm">
          Nota de crédito ({invoice.creditReason ? CREDIT_REASON_LABELS[invoice.creditReason].toLowerCase() : "-"}) de la factura{" "}
          <Link href={invoiceHref(invoice.related.invoiceId)} className="link font-mono">
            {invoice.related.folio}
          </Link>{" "}
          · UUID relacionado {invoice.related.uuid}
          {invoice.advanceId && (
            <Link href={invoiceHref(invoice.advanceId, "advance")} className="link ml-2">
              ver anticipo
            </Link>
          )}
          {invoice.returnIds.map((id) => (
            <Link key={id} href={`${SALE_RETURNS_PATH}?id=${encodeURIComponent(id)}`} className="link ml-2">
              ver devolución
            </Link>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {isDraft && can.update && !notInvoice && !invoice.global && (
          <Link href={`${INVOICES_PATH}?id=${encodeURIComponent(invoice.id)}&view_type=form`} className="btn btn-sm">
            <Pencil className="size-4" />
            Editar
          </Link>
        )}
        {isDraft && can.delete && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={remove}>
            <Trash2 className="size-4" />
            Borrar
          </button>
        )}
        {isDraft && can.confirm && (
          <button type="button" className="btn btn-sm" onClick={confirm}>
            <CheckCircle2 className="size-4" />
            Confirmar
          </button>
        )}
        {((isDraft && can.confirm) || invoice.status === "confirmed") && can.stamp && (
          <button type="button" className="btn btn-primary btn-sm" onClick={stamp}>
            <Stamp className="size-4" />
            Timbrar
          </button>
        )}
        {invoice.status === "stamped" && !notInvoice && can.creditNote && (invoice.balance > 0 || !!invoice.global) && (
          <button type="button" className="btn btn-sm" onClick={() => setCrediting(true)}>
            <FileMinus className="size-4" />
            Nota de crédito
          </button>
        )}
        {invoice.status === "stamped" && !notInvoice && can.payment && invoice.balance > 0 && (
          <Link href={newPaymentHref(invoice.client.id, invoice.id)} className="btn btn-sm">
            Registrar pago
          </Link>
        )}
        {invoice.status === "stamped" && !notInvoice && invoice.balance + 0.005 < invoice.total && (
          <Link href={`${PAYMENTS_PATH}?invoiceId=${invoice.id}`} className="btn btn-ghost btn-sm">
            Ver pagos
          </Link>
        )}
        {invoice.status === "stamped" &&
          !notInvoice &&
          can.cancel &&
          can.create &&
          !invoice.substitutedBy &&
          (invoice.global || invoice.balance + 0.005 >= invoice.total) && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={substitute}>
              <Replace className="size-4" />
              Sustituir
            </button>
          )}
        {invoice.status === "cancelling" && can.cancel && (
          <button type="button" className="btn btn-sm" onClick={checkStatus}>
            <RefreshCw className="size-4" />
            Consultar estatus en el SAT
          </button>
        )}
        {(invoice.status === "stamped" || invoice.status === "confirmed") && can.cancel && (
          <button type="button" className="btn btn-ghost btn-sm text-error" onClick={() => setCancelling(true)}>
            <Ban className="size-4" />
            Cancelar
          </button>
        )}
        <div className="flex-1" />
        {invoice.status === "stamped" && can.email && !invoice.global && (
          <>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setMailing(true)}>
              <Mail className="size-4" />
              Correo
            </button>
            <DocumentWhatsappButton target={{ kind: invoice.kind, id: invoice.id }} title={`Mandar ${label} ${invoice.folio} por WhatsApp`} />
          </>
        )}
        {invoice.stamp && (
          <a href={`${INVOICES_DOWNLOAD_PATH}?doc=${invoice.kind}&kind=xml&id=${invoice.id}`} className="btn btn-ghost btn-sm">
            <FileCode2 className="size-4" />
            XML
          </a>
        )}
        {/* A la derecha aunque baje de renglón: el menú de formatos abre hacia la izquierda */}
        <div className="ml-auto">
          <PdfButtons kind={invoice.kind} id={invoice.id} />
        </div>
      </div>

      {invoice.status === "cancelled" && invoice.cancellation && (
        <div role="alert" className="alert alert-error alert-soft text-sm">
          Cancelada ({dateTime(invoice.cancelledAt)}) · motivo {invoice.cancellation.motive}: {invoice.cancellation.reason}
          {invoice.cancellation.substitution ? ` · sustituida por ${invoice.cancellation.substitution}` : ""}
          {invoice.cancellation.satCode === "201" ? " · solicitud recibida por el SAT" : ""}
        </div>
      )}

      <dl className="grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2">
          <dt className="text-base-content/60"><IconLabel>Cliente</IconLabel></dt>
          <dd>
            <span className="font-medium">{invoice.client.businessName}</span> · {invoice.client.rfc}
            <div className="text-base-content/60 text-xs">
              {invoice.client.code} · {invoice.client.name} · régimen {invoice.client.taxRegime} · CP {invoice.client.zipCode}
            </div>
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Pedidos</IconLabel></dt>
          <dd className="flex flex-wrap gap-2">
            {invoice.orders.map((order) => (
              <Link key={order.id} href={`${SALE_ORDERS_PATH}?id=${encodeURIComponent(order.id)}`} className="link font-mono">
                {order.folio}
              </Link>
            ))}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Fecha · vence</IconLabel></dt>
          <dd>
            {invoice.date} · {invoice.dueDate}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Método · forma de pago</IconLabel></dt>
          <dd>
            {invoice.paymentMethod} · {invoice.paymentForm}
          </dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Moneda</IconLabel></dt>
          <dd>{invoice.currency === "MXN" ? "MXN" : `${invoice.currency} · tipo de cambio ${rateText(invoice.exchangeRate)}`}</dd>
        </div>
        <div>
          <dt className="text-base-content/60"><IconLabel>Uso del CFDI</IconLabel></dt>
          <dd>{invoice.cfdiUse}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-base-content/60"><IconLabel>Timbre</IconLabel></dt>
          <dd>
            {invoice.stamp ? (
              <>
                <span className="font-mono">{invoice.stamp.uuid}</span>
                <span className="text-base-content/60 text-xs">
                  {" "}
                  · {invoice.stamp.provider === "simulated" ? "simulado" : `SW ${invoice.stamp.environment === "test" ? "pruebas" : "producción"}`} ·{" "}
                  {dateTime(invoice.stamp.stampedAt)}
                </span>
              </>
            ) : (
              "Sin timbrar"
            )}
          </dd>
        </div>
        {invoice.status === "stamped" && !notInvoice && (
          <div>
            <dt className="text-base-content/60"><IconLabel>Saldo</IconLabel></dt>
            <dd className={invoice.overdue ? "text-error font-medium" : ""}>
              {money(invoice.balance)} · {invoice.overdue ? "Vencida" : INVOICE_PAYMENT_LABELS[invoice.paymentStatus]}
            </dd>
          </div>
        )}
        {invoice.notes && (
          <div className="sm:col-span-2">
            <dt className="text-base-content/60"><IconLabel>Notas</IconLabel></dt>
            <dd>{invoice.notes}</dd>
          </div>
        )}
      </dl>

      <div className="overflow-x-auto">
        <table className="table table-sm">
          <thead>
            <tr>
              <th className="w-10 text-right">#</th>
              <th>Pedido</th>
              <th>Clave SAT</th>
              <th>Descripción</th>
              <th className="text-right">Cantidad</th>
              <th>Unidad</th>
              <th className="text-right">Precio</th>
              <th className="text-right">Descuento</th>
              <th>Impuestos</th>
              <th className="text-right">Importe</th>
            </tr>
          </thead>
          <tbody>
            {(invoice.lines ?? []).map((line) => (
              <tr key={line.id}>
                <td className="text-base-content/60 text-right tabular-nums">{line.lineNumber}</td>
                <td className="font-mono text-xs">{line.orderFolio}</td>
                <td className="font-mono text-xs">{line.satProductKey}</td>
                <td>{line.description}</td>
                <td className="text-right tabular-nums">{line.quantity}</td>
                <td className="text-xs">
                  {line.satUnitKey} · {line.unitName}
                </td>
                <td className="text-right tabular-nums">{money(line.unitPrice)}</td>
                <td className="text-right tabular-nums">{line.discountAmount ? money(line.discountAmount) : "-"}</td>
                <td className="text-xs">
                  {(line.taxes ?? []).length
                    ? line.taxes.map((tax) => (
                        <div key={tax.label} className={tax.kind === "withholding" ? "text-error" : ""}>
                          {tax.label}
                          {tax.factorType !== "Exento" ? ` ${tax.kind === "withholding" ? "−" : ""}${money(tax.amount)}` : ""}
                        </div>
                      ))
                    : "Sin impuestos"}
                </td>
                <td className="text-right tabular-nums">{money(line.amount)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={9} className="text-right">
                Subtotal
              </td>
              <td className="text-right tabular-nums">{money(invoice.subtotal)}</td>
            </tr>
            {invoice.discountTotal > 0 && (
              <tr>
                <td colSpan={9} className="text-right">
                  Descuento
                </td>
                <td className="text-right tabular-nums">−{money(invoice.discountTotal)}</td>
              </tr>
            )}
            {(invoice.taxSummary ?? []).map((tax) => (
              <tr key={`${tax.kind}-${tax.label}`}>
                <td colSpan={9} className="text-right">
                  {tax.label}
                  {tax.label.includes("exento") ? ` (base ${money(tax.base)})` : ""}
                </td>
                <td className={`text-right tabular-nums ${tax.kind === "withholding" ? "text-error" : ""}`}>
                  {tax.kind === "withholding" ? "−" : ""}
                  {money(tax.amount)}
                </td>
              </tr>
            ))}
            <tr className="font-semibold">
              <td colSpan={9} className="text-right">
                Total
              </td>
              <td className="text-right tabular-nums">{money(invoice.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      {invoice.creditNotes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-base-content/70">Notas de crédito:</span>
          {invoice.creditNotes.map((note) => (
            <Link key={note.id} href={invoiceHref(note.id, "credit_note")} className="flex items-center gap-1">
              <span className="link font-mono">{note.folio ?? "(borrador)"}</span>
              <span className="text-base-content/60">
                {note.reason ? CREDIT_REASON_LABELS[note.reason] : ""} · {money(note.total)}
              </span>
              <span className={`badge badge-soft badge-xs ${INVOICE_STATUS_BADGE[note.status]}`}>{INVOICE_STATUS_LABELS[note.status]}</span>
            </Link>
          ))}
        </div>
      )}

      <EmailLog emails={invoice.emails ?? []} />

      <ul className="timeline timeline-vertical timeline-compact text-sm">
        {invoice.statusHistory.map((item, index) => (
          <li key={`${item.at}-${index}`}>
            {index > 0 && <hr />}
            <div className="timeline-middle text-primary">●</div>
            <div className="timeline-end mb-2">
              <span className="font-medium">{INVOICE_STATUS_LABELS[item.status]}</span>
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
